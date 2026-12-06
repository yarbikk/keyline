use crate::core::config::{ConfigState, SteamConfig};
use crate::core::layout::query_variants;
use crate::core::module_trait::CastModule;
use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};
use tauri::{AppHandle, Manager, State};

const RECENT_LIMIT: usize = 20;
const MAX_ICON_BYTES: usize = 2_000_000;

#[derive(Clone, Debug)]
struct IndexedGame {
    app_id: String,
    name: String,
    name_lower: String,
    install_path: PathBuf,
    library_label: String,
    size_bytes: u64,
    last_played: u64,
    icon: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SteamGameResult {
    pub app_id: String,
    pub name: String,
    pub subtitle: String,
    pub size_label: String,
    pub install_path: String,
    pub score: i32,
    pub icon: Option<String>,
}

#[derive(Default)]
struct SteamIndex {
    games: Vec<IndexedGame>,
    recent_app_ids: Vec<String>,
}

#[derive(Clone)]
pub struct SteamState {
    inner: Arc<RwLock<SteamIndex>>,
    config: ConfigState,
}

impl SteamState {
    pub fn new(config: ConfigState) -> Self {
        Self {
            inner: Arc::new(RwLock::new(SteamIndex::default())),
            config,
        }
    }
}

pub struct SteamModule;

impl CastModule for SteamModule {
    fn id(&self) -> &'static str {
        "steam"
    }

    fn name(&self) -> &'static str {
        "Steam Games"
    }

    fn version(&self) -> &'static str {
        "0.1.0"
    }

    fn init(&self, app: &AppHandle) -> Result<(), String> {
        let config = app.state::<ConfigState>().inner().clone();
        let state = SteamState::new(config);
        app.manage(state.clone());
        spawn_steam_refresh(state);
        Ok(())
    }
}

pub fn trigger_refresh_from_handle(app: &AppHandle) {
    if let Some(state) = app.try_state::<SteamState>() {
        spawn_steam_refresh(state.inner().clone());
    }
}

fn spawn_steam_refresh(state: SteamState) {
    std::thread::spawn(move || {
        let cfg = state.config.get().steam;
        let games = scan_steam_games(&cfg);
        if let Ok(mut guard) = state.inner.write() {
            guard.games = games;
        }
    });
}

#[cfg(windows)]
fn to_wide(s: &str) -> Vec<u16> {
    use std::ffi::OsStr;
    use std::iter::once;
    use std::os::windows::ffi::OsStrExt;
    OsStr::new(s).encode_wide().chain(once(0)).collect()
}

#[cfg(windows)]
fn read_registry_string(
    root: windows::Win32::System::Registry::HKEY,
    subkey: &str,
    value_name: &str,
) -> Option<String> {
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::ERROR_SUCCESS;
    use windows::Win32::System::Registry::{
        RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, KEY_READ, REG_SZ, REG_VALUE_TYPE,
    };

    let subkey_w = to_wide(subkey);
    let value_w = to_wide(value_name);
    let mut hkey = HKEY::default();

    let open_res =
        unsafe { RegOpenKeyExW(root, PCWSTR(subkey_w.as_ptr()), 0, KEY_READ, &mut hkey) };
    if open_res != ERROR_SUCCESS {
        return None;
    }

    let mut reg_type = REG_VALUE_TYPE::default();
    let mut byte_len: u32 = 0;
    let size_res = unsafe {
        RegQueryValueExW(
            hkey,
            PCWSTR(value_w.as_ptr()),
            None,
            Some(&mut reg_type),
            None,
            Some(&mut byte_len),
        )
    };

    if size_res != ERROR_SUCCESS || byte_len == 0 || reg_type != REG_SZ {
        unsafe {
            let _ = RegCloseKey(hkey);
        }
        return None;
    }

    let mut buf = vec![0u8; byte_len as usize];
    let query_res = unsafe {
        RegQueryValueExW(
            hkey,
            PCWSTR(value_w.as_ptr()),
            None,
            Some(&mut reg_type),
            Some(buf.as_mut_ptr()),
            Some(&mut byte_len),
        )
    };

    unsafe {
        let _ = RegCloseKey(hkey);
    }

    if query_res != ERROR_SUCCESS {
        return None;
    }

    let u16_len = (byte_len as usize) / 2;
    let wide: Vec<u16> = buf
        .chunks_exact(2)
        .take(u16_len)
        .map(|chunk| u16::from_le_bytes([chunk[0], chunk[1]]))
        .take_while(|&c| c != 0)
        .collect();

    let s = String::from_utf16_lossy(&wide).trim().to_string();
    if s.is_empty() {
        None
    } else {
        Some(s)
    }
}

fn find_steam_root(path_override: &str) -> Option<PathBuf> {
    #[cfg(windows)]
    {
        use windows::Win32::System::Registry::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};

        let mut candidates: Vec<Option<String>> = Vec::new();
        if !path_override.trim().is_empty() {
            candidates.push(Some(path_override.trim().to_string()));
        }
        candidates.extend([
            read_registry_string(HKEY_CURRENT_USER, r"Software\Valve\Steam", "SteamPath"),
            read_registry_string(
                HKEY_LOCAL_MACHINE,
                r"SOFTWARE\WOW6432Node\Valve\Steam",
                "InstallPath",
            ),
            read_registry_string(HKEY_LOCAL_MACHINE, r"SOFTWARE\Valve\Steam", "InstallPath"),
            Some(r"C:\Program Files (x86)\Steam".to_string()),
            Some(r"C:\Program Files\Steam".to_string()),
            Some(r"D:\Steam".to_string()),
        ]);

        for candidate in candidates.into_iter().flatten() {
            let normalized = candidate.replace('/', "\\");
            let path = PathBuf::from(normalized);
            if path.join("steamapps").is_dir() || path.join("steam.exe").is_file() {
                return Some(path);
            }
        }
        None
    }

    #[cfg(not(windows))]
    {
        let _ = path_override;
        None
    }
}

fn parse_vdf_kv_line(line: &str) -> Option<(String, String)> {
    let mut parts = Vec::new();
    let mut chars = line.chars().peekable();

    while let Some(ch) = chars.next() {
        if ch == '"' {
            let mut val = String::new();
            while let Some(inner) = chars.next() {
                if inner == '\\' {
                    if let Some(next_ch) = chars.next() {
                        val.push(next_ch);
                    }
                } else if inner == '"' {
                    break;
                } else {
                    val.push(inner);
                }
            }
            parts.push(val);
            if parts.len() == 2 {
                break;
            }
        }
    }

    if parts.len() == 2 {
        Some((parts[0].clone(), parts[1].clone()))
    } else {
        None
    }
}

fn discover_library_folders(steam_root: &Path, extra_libraries: &[String]) -> Vec<PathBuf> {
    let mut libraries = Vec::new();
    let mut seen = HashSet::new();

    let mut add_lib = |p: PathBuf| {
        let key = p.to_string_lossy().to_lowercase();
        if p.join("steamapps").is_dir() && seen.insert(key) {
            libraries.push(p);
        }
    };

    add_lib(steam_root.to_path_buf());

    let vdf_path = steam_root.join("steamapps").join("libraryfolders.vdf");
    if let Ok(content) = fs::read_to_string(vdf_path) {
        for line in content.lines() {
            if let Some((k, v)) = parse_vdf_kv_line(line) {
                if k.eq_ignore_ascii_case("path") && !v.trim().is_empty() {
                    add_lib(PathBuf::from(v.trim().replace('/', "\\")));
                }
            }
        }
    }

    for extra in extra_libraries {
        let trimmed = extra.trim();
        if !trimmed.is_empty() {
            add_lib(PathBuf::from(trimmed.replace('/', "\\")));
        }
    }

    libraries
}

fn derive_library_label(library: &Path) -> String {
    let s = library.to_string_lossy();
    let bytes = s.as_bytes();
    if bytes.len() >= 2 && bytes[1] == b':' {
        format!("{}:", (bytes[0] as char).to_ascii_uppercase())
    } else {
        "Steam".to_string()
    }
}

fn is_non_game_tool(app_id: &str, name_lower: &str) -> bool {
    app_id == "228980"
        || name_lower.starts_with("steamworks common redistributables")
        || name_lower.starts_with("proton ")
        || name_lower.starts_with("steam linux runtime")
}

fn is_40_hex_stem(path: &Path) -> bool {
    let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
        return false;
    };
    stem.len() == 40 && stem.chars().all(|c| c.is_ascii_hexdigit())
}

fn is_image_ext(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
            .as_deref(),
        Some("jpg" | "jpeg" | "png")
    )
}

fn encode_image_data_uri(path: &Path) -> Option<String> {
    use base64::{engine::general_purpose::STANDARD, Engine as _};

    let meta = fs::metadata(path).ok()?;
    if meta.len() == 0 || meta.len() as usize > MAX_ICON_BYTES {
        return None;
    }

    let bytes = fs::read(path).ok()?;
    if bytes.is_empty() || bytes.len() > MAX_ICON_BYTES {
        return None;
    }

    let mime = match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .as_deref()
    {
        Some("png") => "image/png",
        _ => "image/jpeg",
    };

    let b64 = STANDARD.encode(bytes);
    Some(format!("data:{mime};base64,{b64}"))
}

fn load_steam_icon(cache_dir: &Path, app_id: &str) -> Option<String> {
    let app_cache = cache_dir.join(app_id);

    if app_cache.is_dir() {
        if let Ok(entries) = fs::read_dir(&app_cache) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_file() && is_image_ext(&path) && is_40_hex_stem(&path) {
                    if let Some(uri) = encode_image_data_uri(&path) {
                        return Some(uri);
                    }
                }
            }
        }
    }

    for ext in ["jpg", "png"] {
        let flat = cache_dir.join(format!("{app_id}_icon.{ext}"));
        if flat.is_file() {
            if let Some(uri) = encode_image_data_uri(&flat) {
                return Some(uri);
            }
        }
    }

    if app_cache.is_dir() {
        let fallback_names = ["logo.png", "library_header.jpg", "header.jpg"];
        for file_name in fallback_names {
            let direct = app_cache.join(file_name);
            if direct.is_file() {
                if let Some(uri) = encode_image_data_uri(&direct) {
                    return Some(uri);
                }
            }
        }

        if let Ok(entries) = fs::read_dir(&app_cache) {
            let subdirs: Vec<PathBuf> = entries
                .flatten()
                .map(|e| e.path())
                .filter(|p| p.is_dir())
                .collect();

            for file_name in fallback_names {
                for sub in &subdirs {
                    let nested = sub.join(file_name);
                    if nested.is_file() {
                        if let Some(uri) = encode_image_data_uri(&nested) {
                            return Some(uri);
                        }
                    }
                }
            }
        }
    }

    None
}

fn scan_steam_games(cfg: &SteamConfig) -> Vec<IndexedGame> {
    let Some(steam_root) = find_steam_root(&cfg.steam_path_override) else {
        return Vec::new();
    };

    let libraries = discover_library_folders(&steam_root, &cfg.extra_libraries);
    let cache_dir = steam_root.join("appcache").join("librarycache");

    let mut games = Vec::new();
    let mut seen_app_ids = HashSet::new();

    for library in libraries {
        let steamapps = library.join("steamapps");
        let Ok(entries) = fs::read_dir(&steamapps) else {
            continue;
        };

        let library_label = derive_library_label(&library);

        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let Some(file_name) = path.file_name().and_then(|n| n.to_str()) else {
                continue;
            };
            if !file_name.starts_with("appmanifest_") || !file_name.ends_with(".acf") {
                continue;
            }

            let Ok(content) = fs::read_to_string(&path) else {
                continue;
            };

            let mut app_id = String::new();
            let mut name = String::new();
            let mut installdir = String::new();
            let mut state_flags: Option<u64> = None;
            let mut last_played: u64 = 0;
            let mut size_bytes: u64 = 0;

            for line in content.lines() {
                let Some((k, v)) = parse_vdf_kv_line(line) else {
                    continue;
                };
                if k.eq_ignore_ascii_case("appid") {
                    app_id = v;
                } else if k.eq_ignore_ascii_case("name") {
                    name = v;
                } else if k.eq_ignore_ascii_case("installdir") {
                    installdir = v;
                } else if k.eq_ignore_ascii_case("StateFlags") {
                    state_flags = v.parse::<u64>().ok();
                } else if k.eq_ignore_ascii_case("LastPlayed") {
                    last_played = v.parse::<u64>().unwrap_or(0);
                } else if k.eq_ignore_ascii_case("SizeOnDisk") {
                    size_bytes = v.parse::<u64>().unwrap_or(0);
                }
            }

            let app_id = app_id.trim().to_string();
            let name = name.trim().to_string();
            if app_id.is_empty() || name.is_empty() {
                continue;
            }

            if let Some(flags) = state_flags {
                if (flags & 4) == 0 {
                    continue;
                }
            }

            let name_lower = name.to_lowercase();
            if is_non_game_tool(&app_id, &name_lower) || !seen_app_ids.insert(app_id.clone()) {
                continue;
            }

            let install_path = if installdir.trim().is_empty() {
                steamapps.join("common")
            } else {
                steamapps.join("common").join(installdir.trim())
            };

            let icon = if cache_dir.is_dir() {
                load_steam_icon(&cache_dir, &app_id)
            } else {
                None
            };

            games.push(IndexedGame {
                app_id,
                name,
                name_lower,
                install_path,
                library_label: library_label.clone(),
                size_bytes,
                last_played,
                icon,
            });
        }
    }

    games.sort_by(|a, b| {
        b.last_played
            .cmp(&a.last_played)
            .then_with(|| a.name_lower.cmp(&b.name_lower))
    });

    games
}

fn format_size_label(bytes: u64) -> String {
    if bytes == 0 {
        return String::new();
    }
    const GB: f64 = 1_073_741_824.0;
    const MB: f64 = 1_048_576.0;
    if bytes as f64 >= GB {
        format!("{:.1} GB", (bytes as f64) / GB)
    } else {
        format!("{} MB", ((bytes as f64) / MB).round() as u64)
    }
}

fn word_prefix_match(name_lower: &str, query_lower: &str) -> bool {
    name_lower
        .split(|c: char| !c.is_alphanumeric())
        .filter(|w| !w.is_empty())
        .any(|word| word.starts_with(query_lower))
}

fn acronym_match(name_lower: &str, query_lower: &str) -> bool {
    let acronym: String = name_lower
        .split(|c: char| !c.is_alphanumeric())
        .filter_map(|w| w.chars().next())
        .collect();
    !acronym.is_empty() && acronym.starts_with(query_lower)
}

fn fuzzy_subsequence_score(haystack: &str, needle: &str) -> Option<i32> {
    let mut needle_chars = needle.chars().peekable();
    let mut consecutive = 0i32;
    let mut max_consecutive = 0i32;

    for ch in haystack.chars() {
        if needle_chars.peek() == Some(&ch) {
            needle_chars.next();
            consecutive += 1;
            if consecutive > max_consecutive {
                max_consecutive = consecutive;
            }
            if needle_chars.peek().is_none() {
                return Some((220 + max_consecutive * 25).min(360));
            }
        } else {
            consecutive = 0;
        }
    }

    None
}

fn score_game(game: &IndexedGame, query_lower: &str, recent_bonus: i32) -> Option<i32> {
    let last_played_bonus = if game.last_played > 0 { 30 } else { 0 };

    if query_lower.is_empty() {
        return Some(90 + recent_bonus + last_played_bonus);
    }

    let base = if game.app_id == query_lower {
        950
    } else if game.name_lower == query_lower {
        1000
    } else if game.name_lower.starts_with(query_lower) {
        let len_diff = game
            .name_lower
            .chars()
            .count()
            .saturating_sub(query_lower.chars().count());
        850 - (len_diff.min(100) as i32)
    } else if word_prefix_match(&game.name_lower, query_lower) {
        720
    } else if acronym_match(&game.name_lower, query_lower) {
        650
    } else if game.name_lower.contains(query_lower) {
        520
    } else if let Some(fuzzy) = fuzzy_subsequence_score(&game.name_lower, query_lower) {
        fuzzy
    } else {
        return None;
    };

    Some(base + recent_bonus + last_played_bonus)
}

fn score_game_variant(game: &IndexedGame, variant: &str, recent_bonus: i32) -> Option<i32> {
    if variant == "steam" || variant == "стим" {
        let last_played_bonus = if game.last_played > 0 { 30 } else { 0 };
        return Some(900 + recent_bonus + last_played_bonus);
    }
    if let Some(rest) = variant.strip_prefix("steam ") {
        let rest_trimmed = rest.trim();
        return score_game(game, rest_trimmed, recent_bonus).map(|s| s + 150);
    }
    if let Some(rest) = variant.strip_prefix("стим ") {
        let rest_trimmed = rest.trim();
        return score_game(game, rest_trimmed, recent_bonus).map(|s| s + 150);
    }
    score_game(game, variant, recent_bonus)
}

fn shell_open(target: &str) -> Result<(), String> {
    #[cfg(windows)]
    {
        use windows::core::PCWSTR;
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::Shell::ShellExecuteW;
        use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

        let open_w = to_wide("open");
        let target_w = to_wide(target);

        let res = unsafe {
            ShellExecuteW(
                HWND(std::ptr::null_mut()),
                PCWSTR(open_w.as_ptr()),
                PCWSTR(target_w.as_ptr()),
                PCWSTR::null(),
                PCWSTR::null(),
                SW_SHOWNORMAL,
            )
        };

        if (res.0 as isize) > 32 {
            Ok(())
        } else {
            Err(format!(
                "Failed to open Steam target (ShellExecuteW code {})",
                res.0 as isize
            ))
        }
    }

    #[cfg(not(windows))]
    {
        let _ = target;
        Err("Steam actions are only supported on Windows".to_string())
    }
}

#[tauri::command]
pub fn steam_search(
    state: State<'_, SteamState>,
    query: String,
    limit: Option<usize>,
) -> Vec<SteamGameResult> {
    let cfg = state.config.get().steam;
    let variants = query_variants(&query);
    let is_empty = variants.len() == 1 && variants[0].is_empty();
    let max_items = limit.unwrap_or(if is_empty {
        cfg.empty_query_limit
    } else {
        cfg.max_results
    });

    if max_items == 0 {
        return Vec::new();
    }

    let Ok(guard) = state.inner.read() else {
        return Vec::new();
    };

    let mut matches: Vec<(i32, &IndexedGame)> = guard
        .games
        .iter()
        .filter_map(|game| {
            let recent_pos = guard
                .recent_app_ids
                .iter()
                .position(|id| id == &game.app_id);

            let recent_bonus = match recent_pos {
                Some(pos) if is_empty => 120 - (pos as i32 * 10),
                Some(_) => 120,
                None => 0,
            };

            let best = variants
                .iter()
                .enumerate()
                .filter_map(|(idx, variant)| {
                    let penalty = if idx == 0 { 0 } else { -5 };
                    score_game_variant(game, variant, recent_bonus).map(|s| s + penalty)
                })
                .max()?;

            Some((best, game))
        })
        .collect();

    matches.sort_by(|(sa, a), (sb, b)| {
        sb.cmp(sa)
            .then_with(|| b.last_played.cmp(&a.last_played))
            .then_with(|| a.name_lower.cmp(&b.name_lower))
    });
    matches.truncate(max_items);

    matches
        .into_iter()
        .map(|(score, game)| {
            let size_label = format_size_label(game.size_bytes);
            let subtitle = if size_label.is_empty() {
                format!("Steam ({})", game.library_label)
            } else {
                format!("{size_label} · Steam ({})", game.library_label)
            };
            SteamGameResult {
                app_id: game.app_id.clone(),
                name: game.name.clone(),
                subtitle,
                size_label,
                install_path: game.install_path.to_string_lossy().into_owned(),
                score,
                icon: game.icon.clone(),
            }
        })
        .collect()
}

#[tauri::command]
pub fn steam_launch(state: State<'_, SteamState>, app_id: String) -> Result<(), String> {
    let uri = format!("steam://rungameid/{app_id}");
    shell_open(&uri)?;

    if let Ok(mut guard) = state.inner.write() {
        guard.recent_app_ids.retain(|existing| existing != &app_id);
        guard.recent_app_ids.insert(0, app_id);
        guard.recent_app_ids.truncate(RECENT_LIMIT);
    }

    Ok(())
}

#[tauri::command]
pub fn steam_open_library(app_id: String) -> Result<(), String> {
    shell_open(&format!("steam://nav/games/details/{app_id}"))
}

#[tauri::command]
pub fn steam_open_store(app_id: String) -> Result<(), String> {
    shell_open(&format!("steam://store/{app_id}"))
}

#[tauri::command]
pub fn steam_open_folder(state: State<'_, SteamState>, app_id: String) -> Result<(), String> {
    let install_path = {
        let guard = state
            .inner
            .read()
            .map_err(|_| "Failed to lock Steam index".to_string())?;
        guard
            .games
            .iter()
            .find(|g| g.app_id == app_id)
            .map(|g| g.install_path.clone())
            .ok_or_else(|| "Steam game not found in index".to_string())?
    };

    let target = if install_path.exists() {
        install_path
    } else if let Some(parent) = install_path.parent().filter(|p| p.exists()) {
        parent.to_path_buf()
    } else {
        return Err("Game folder does not exist on disk".to_string());
    };

    shell_open(&target.to_string_lossy())
}

#[tauri::command]
pub fn steam_refresh(state: State<'_, SteamState>) {
    spawn_steam_refresh(state.inner().clone());
}
