use crate::core::config::{AppsConfig, ConfigState};
use crate::core::layout::query_variants;
use crate::core::module_trait::CastModule;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet, VecDeque};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{mpsc, Arc, Mutex, RwLock};
use tauri::{AppHandle, Manager, State};

const RECENT_LIMIT: usize = 20;

#[derive(Clone, Debug)]
enum LaunchTarget {
    Path(String),
    AppId(String),
}

#[derive(Clone, Debug)]
struct IndexedApp {
    id: String,
    name: String,
    name_lower: String,
    keywords_lower: String,
    subtitle: String,
    source: String,
    target: LaunchTarget,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSearchResult {
    pub id: String,
    pub name: String,
    pub subtitle: String,
    pub source: String,
    pub score: i32,
    pub icon: Option<String>,
}

#[derive(Default)]
struct AppsIndex {
    apps: Vec<IndexedApp>,
    recent_ids: Vec<String>,
}

struct FetchIconJob {
    id: String,
    target: LaunchTarget,
    reply: mpsc::Sender<Option<String>>,
}

struct IconQueue {
    high: Mutex<VecDeque<FetchIconJob>>,
    low: Mutex<VecDeque<(String, LaunchTarget)>>,
    notify: mpsc::Sender<()>,
}

impl IconQueue {
    fn new(notify: mpsc::Sender<()>) -> Self {
        Self {
            high: Mutex::new(VecDeque::new()),
            low: Mutex::new(VecDeque::new()),
            notify,
        }
    }

    fn enqueue_high(&self, job: FetchIconJob) {
        if let Ok(mut guard) = self.high.lock() {
            guard.push_back(job);
            let _ = self.notify.send(());
        }
    }

    fn enqueue_prewarm(&self, items: Vec<(String, LaunchTarget)>) {
        if items.is_empty() {
            return;
        }
        if let Ok(mut guard) = self.low.lock() {
            for item in items {
                guard.push_back(item);
            }
            let _ = self.notify.send(());
        }
    }

    fn pop_high(&self) -> Option<FetchIconJob> {
        self.high.lock().ok().and_then(|mut g| g.pop_front())
    }

    fn pop_low(&self) -> Option<(String, LaunchTarget)> {
        self.low.lock().ok().and_then(|mut g| g.pop_front())
    }
}

#[derive(Clone)]
pub struct AppsState {
    inner: Arc<RwLock<AppsIndex>>,
    icon_cache: Arc<RwLock<HashMap<String, Option<String>>>>,
    icon_queue: Arc<IconQueue>,
    config: ConfigState,
}

impl AppsState {
    pub fn new(config: ConfigState) -> Self {
        let (tx, rx) = mpsc::channel();
        let icon_cache = Arc::new(RwLock::new(HashMap::new()));
        let icon_queue = Arc::new(IconQueue::new(tx));

        spawn_icon_worker(rx, Arc::clone(&icon_queue), Arc::clone(&icon_cache));

        Self {
            inner: Arc::new(RwLock::new(AppsIndex::default())),
            icon_cache,
            icon_queue,
            config,
        }
    }
}

pub struct AppsModule;

impl CastModule for AppsModule {
    fn id(&self) -> &'static str {
        "apps"
    }

    fn name(&self) -> &'static str {
        "Applications"
    }

    fn version(&self) -> &'static str {
        "0.1.0"
    }

    fn init(&self, app: &AppHandle) -> Result<(), String> {
        let config = app.state::<ConfigState>().inner().clone();
        let state = AppsState::new(config);
        app.manage(state.clone());
        spawn_index_refresh(state);
        Ok(())
    }
}

pub fn trigger_refresh_from_handle(app: &AppHandle) {
    if let Some(state) = app.try_state::<AppsState>() {
        spawn_index_refresh(state.inner().clone());
    }
}

fn spawn_icon_worker(
    rx: mpsc::Receiver<()>,
    queue: Arc<IconQueue>,
    cache: Arc<RwLock<HashMap<String, Option<String>>>>,
) {
    std::thread::spawn(move || {
        #[cfg(windows)]
        let _com = ComStaGuard::init();

        let resolve_and_cache = |id: &str, target: &LaunchTarget| -> Option<String> {
            if let Ok(guard) = cache.read() {
                if let Some(cached) = guard.get(id) {
                    return cached.clone();
                }
            }
            let extracted = extract_icon_data_uri(target);
            if let Ok(mut guard) = cache.write() {
                guard.insert(id.to_string(), extracted.clone());
            }
            extracted
        };

        while rx.recv().is_ok() {
            loop {
                while let Some(job) = queue.pop_high() {
                    let result = resolve_and_cache(&job.id, &job.target);
                    let _ = job.reply.send(result);
                }

                if let Some((id, target)) = queue.pop_low() {
                    let already_cached = cache
                        .read()
                        .map(|g| g.contains_key(&id))
                        .unwrap_or(false);
                    if !already_cached {
                        let _ = resolve_and_cache(&id, &target);
                    }
                    continue;
                }

                break;
            }
        }
    });
}

#[cfg(windows)]
struct ComStaGuard {
    initialized: bool,
}

#[cfg(windows)]
impl ComStaGuard {
    fn init() -> Self {
        use windows::Win32::System::Com::{CoInitializeEx, COINIT_APARTMENTTHREADED};
        let hr = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
        Self {
            initialized: hr.is_ok(),
        }
    }
}

#[cfg(windows)]
impl Drop for ComStaGuard {
    fn drop(&mut self) {
        if self.initialized {
            use windows::Win32::System::Com::CoUninitialize;
            unsafe {
                CoUninitialize();
            }
        }
    }
}

fn spawn_index_refresh(state: AppsState) {
    std::thread::spawn(move || {
        let cfg = state.config.get().apps;

        let phase1 = scan_shortcuts_phase(&cfg);
        let phase1_prewarm: Vec<(String, LaunchTarget)> = phase1
            .iter()
            .map(|a| (a.id.clone(), a.target.clone()))
            .collect();

        if let Ok(mut guard) = state.inner.write() {
            guard.apps = phase1.clone();
        }
        state.icon_queue.enqueue_prewarm(phase1_prewarm);

        let merged = merge_with_start_apps(phase1, &cfg);
        let merged_prewarm: Vec<(String, LaunchTarget)> = merged
            .iter()
            .map(|a| (a.id.clone(), a.target.clone()))
            .collect();

        if let Ok(mut guard) = state.inner.write() {
            guard.apps = merged;
        }
        state.icon_queue.enqueue_prewarm(merged_prewarm);
    });
}

fn is_junk_name(name_lower: &str, excluded_keywords: &[String]) -> bool {
    excluded_keywords
        .iter()
        .any(|kw| !kw.is_empty() && name_lower.contains(kw))
}

fn extract_keywords(text: &str) -> String {
    text.split(|c: char| !c.is_alphanumeric())
        .filter(|s| s.len() >= 2)
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

fn scan_shortcuts_phase(cfg: &AppsConfig) -> Vec<IndexedApp> {
    #[cfg(windows)]
    {
        let mut results = Vec::new();
        let mut seen_names = HashSet::new();

        let mut dirs: Vec<(PathBuf, &str, usize)> = Vec::new();
        if let Ok(appdata) = std::env::var("APPDATA") {
            dirs.push((
                PathBuf::from(appdata).join("Microsoft\\Windows\\Start Menu\\Programs"),
                "Start Menu",
                5,
            ));
        }
        if let Ok(programdata) = std::env::var("PROGRAMDATA") {
            dirs.push((
                PathBuf::from(programdata).join("Microsoft\\Windows\\Start Menu\\Programs"),
                "Start Menu",
                5,
            ));
        }
        if let Ok(userprofile) = std::env::var("USERPROFILE") {
            dirs.push((PathBuf::from(userprofile).join("Desktop"), "Desktop", 1));
        }
        let public_desktop = std::env::var("PUBLIC")
            .map(|p| PathBuf::from(p).join("Desktop"))
            .unwrap_or_else(|_| PathBuf::from("C:\\Users\\Public\\Desktop"));
        dirs.push((public_desktop, "Desktop", 1));

        for extra in &cfg.extra_dirs {
            let path = PathBuf::from(extra);
            if path.is_dir() {
                dirs.push((path, "Custom", 3));
            }
        }

        for (root, source, max_depth) in dirs {
            collect_apps_in_dir(
                &root,
                source,
                0,
                max_depth,
                &cfg.excluded_keywords,
                &mut seen_names,
                &mut results,
            );
        }

        results.sort_by(|a, b| a.name_lower.cmp(&b.name_lower));
        results
    }

    #[cfg(not(windows))]
    {
        let _ = cfg;
        Vec::new()
    }
}

#[cfg(windows)]
fn collect_apps_in_dir(
    dir: &Path,
    source: &str,
    depth: usize,
    max_depth: usize,
    excluded_keywords: &[String],
    seen_names: &mut HashSet<String>,
    out: &mut Vec<IndexedApp>,
) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(file_type) = entry.file_type() else {
            continue;
        };

        if file_type.is_dir() {
            if depth < max_depth {
                collect_apps_in_dir(
                    &path,
                    source,
                    depth + 1,
                    max_depth,
                    excluded_keywords,
                    seen_names,
                    out,
                );
            }
            continue;
        }

        if !file_type.is_file() {
            continue;
        }

        let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
            continue;
        };
        let ext_lower = ext.to_lowercase();
        if ext_lower != "lnk" && ext_lower != "exe" {
            continue;
        }

        let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
            continue;
        };
        let name = stem.trim().to_string();
        if name.is_empty() {
            continue;
        }

        let name_lower = name.to_lowercase();
        if is_junk_name(&name_lower, excluded_keywords) || !seen_names.insert(name_lower.clone()) {
            continue;
        }

        let parent_name = path
            .parent()
            .and_then(|p| p.file_name())
            .and_then(|s| s.to_str())
            .unwrap_or(source);
        let subtitle = if parent_name.eq_ignore_ascii_case("Programs")
            || parent_name.eq_ignore_ascii_case("Desktop")
        {
            source.to_string()
        } else {
            parent_name.to_string()
        };

        let full_path = path.to_string_lossy().into_owned();
        let keywords_lower = extract_keywords(&format!("{name} {subtitle}"));

        out.push(IndexedApp {
            id: format!("path:{full_path}"),
            name,
            name_lower,
            keywords_lower,
            subtitle,
            source: source.to_string(),
            target: LaunchTarget::Path(full_path),
        });
    }
}

#[derive(Deserialize)]
struct StartAppRaw {
    #[serde(rename = "Name")]
    name: Option<String>,
    #[serde(rename = "AppID")]
    app_id: Option<String>,
}

fn merge_with_start_apps(mut existing: Vec<IndexedApp>, cfg: &AppsConfig) -> Vec<IndexedApp> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;

        const CREATE_NO_WINDOW: u32 = 0x08000000;

        let mut seen_names: HashSet<String> =
            existing.iter().map(|a| a.name_lower.clone()).collect();

        let output = Command::new("powershell.exe")
            .creation_flags(CREATE_NO_WINDOW)
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-WindowStyle",
                "Hidden",
                "-Command",
                "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ConvertTo-Json -InputObject @(Get-StartApps) -Compress",
            ])
            .output();

        if let Ok(out) = output {
            if out.status.success() {
                let text = String::from_utf8_lossy(&out.stdout);
                let parsed = parse_start_apps_json(text.trim());

                for raw in parsed {
                    let Some(name_raw) = raw.name else {
                        continue;
                    };
                    let Some(app_id_raw) = raw.app_id else {
                        continue;
                    };

                    let name = name_raw.trim().to_string();
                    let app_id = app_id_raw.trim().to_string();
                    if name.is_empty() || app_id.is_empty() {
                        continue;
                    }

                    let app_id_lower = app_id.to_lowercase();
                    if app_id_lower.ends_with(".chm")
                        || app_id_lower.ends_with(".hlp")
                        || app_id_lower.ends_with(".txt")
                        || app_id_lower.ends_with(".html")
                        || app_id_lower.ends_with(".url")
                    {
                        continue;
                    }

                    let name_lower = name.to_lowercase();
                    if is_junk_name(&name_lower, &cfg.excluded_keywords)
                        || !seen_names.insert(name_lower.clone())
                    {
                        continue;
                    }

                    let is_store = app_id.contains('!');
                    let subtitle = if app_id_lower.ends_with(".exe") {
                        Path::new(&app_id)
                            .file_name()
                            .and_then(|s| s.to_str())
                            .unwrap_or("Application")
                            .to_string()
                    } else if is_store {
                        "Windows App".to_string()
                    } else {
                        "Application".to_string()
                    };

                    let source = if is_store { "Store" } else { "App" }.to_string();
                    let keywords_lower = extract_keywords(&format!("{name} {app_id}"));

                    existing.push(IndexedApp {
                        id: format!("appid:{app_id}"),
                        name,
                        name_lower,
                        keywords_lower,
                        subtitle,
                        source,
                        target: LaunchTarget::AppId(app_id),
                    });
                }
            }
        }

        existing.sort_by(|a, b| a.name_lower.cmp(&b.name_lower));
        existing
    }

    #[cfg(not(windows))]
    {
        let _ = cfg;
        existing
    }
}

fn parse_start_apps_json(raw: &str) -> Vec<StartAppRaw> {
    if raw.is_empty() {
        return Vec::new();
    }
    let Ok(val) = serde_json::from_str::<serde_json::Value>(raw) else {
        return Vec::new();
    };
    match val {
        serde_json::Value::Array(items) => items
            .into_iter()
            .filter_map(|item| serde_json::from_value::<StartAppRaw>(item).ok())
            .collect(),
        obj @ serde_json::Value::Object(_) => serde_json::from_value::<StartAppRaw>(obj)
            .into_iter()
            .collect(),
        _ => Vec::new(),
    }
}

#[cfg(windows)]
fn to_wide(s: &str) -> Vec<u16> {
    use std::ffi::OsStr;
    use std::iter::once;
    use std::os::windows::ffi::OsStrExt;
    OsStr::new(s).encode_wide().chain(once(0)).collect()
}

fn extract_icon_data_uri(target: &LaunchTarget) -> Option<String> {
    #[cfg(windows)]
    {
        use base64::{engine::general_purpose::STANDARD, Engine as _};
        use windows::core::PCWSTR;
        use windows::Win32::Foundation::SIZE;
        use windows::Win32::Graphics::Gdi::{DeleteObject, HBITMAP, HGDIOBJ};
        use windows::Win32::UI::Shell::{
            IShellItemImageFactory, SHCreateItemFromParsingName, SIIGBF_BIGGERSIZEOK,
            SIIGBF_ICONONLY,
        };

        let parsing_name = match target {
            LaunchTarget::Path(path) => path.clone(),
            LaunchTarget::AppId(app_id) => format!("shell:AppsFolder\\{app_id}"),
        };

        let wide = to_wide(&parsing_name);
        let factory: IShellItemImageFactory =
            unsafe { SHCreateItemFromParsingName(PCWSTR(wide.as_ptr()), None) }.ok()?;

        let size = SIZE { cx: 64, cy: 64 };
        let (primary_flags, fallback_flags) = match target {
            LaunchTarget::Path(_) => (SIIGBF_ICONONLY | SIIGBF_BIGGERSIZEOK, SIIGBF_BIGGERSIZEOK),
            LaunchTarget::AppId(_) => (SIIGBF_BIGGERSIZEOK, SIIGBF_ICONONLY | SIIGBF_BIGGERSIZEOK),
        };

        let hbitmap: HBITMAP = unsafe { factory.GetImage(size, primary_flags) }
            .or_else(|_| unsafe { factory.GetImage(size, fallback_flags) })
            .ok()?;

        let rgba_result = hbitmap_to_rgba(hbitmap);
        unsafe {
            let _ = DeleteObject(HGDIOBJ(hbitmap.0));
        }

        let (width, height, rgba) = rgba_result?;
        let mut png_bytes = Vec::new();
        {
            let mut encoder = png::Encoder::new(&mut png_bytes, width, height);
            encoder.set_color(png::ColorType::Rgba);
            encoder.set_depth(png::BitDepth::Eight);
            let mut writer = encoder.write_header().ok()?;
            writer.write_image_data(&rgba).ok()?;
        }

        let encoded = STANDARD.encode(&png_bytes);
        Some(format!("data:image/png;base64,{encoded}"))
    }

    #[cfg(not(windows))]
    {
        let _ = target;
        None
    }
}

#[cfg(windows)]
fn hbitmap_to_rgba(hbitmap: windows::Win32::Graphics::Gdi::HBITMAP) -> Option<(u32, u32, Vec<u8>)> {
    use std::ffi::c_void;
    use std::mem::size_of;
    use windows::Win32::Foundation::HWND;
    use windows::Win32::Graphics::Gdi::{
        GetDC, GetDIBits, GetObjectW, ReleaseDC, BITMAP, BITMAPINFO, BITMAPINFOHEADER, BI_RGB,
        DIB_RGB_COLORS, HGDIOBJ,
    };

    let mut bmp = BITMAP::default();
    let got = unsafe {
        GetObjectW(
            HGDIOBJ(hbitmap.0),
            size_of::<BITMAP>() as i32,
            Some(&mut bmp as *mut BITMAP as *mut c_void),
        )
    };
    if got == 0 {
        return None;
    }

    let width = bmp.bmWidth;
    let height = bmp.bmHeight.abs();
    if width <= 0 || height <= 0 || width > 512 || height > 512 {
        return None;
    }

    let mut bmi = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER {
            biSize: size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: width,
            biHeight: -height,
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        },
        ..Default::default()
    };

    let pixel_bytes = (width as usize) * (height as usize) * 4;
    let mut buf = vec![0u8; pixel_bytes];

    let hdc = unsafe { GetDC(HWND(std::ptr::null_mut())) };
    if hdc.is_invalid() {
        return None;
    }

    let scan_lines = unsafe {
        GetDIBits(
            hdc,
            hbitmap,
            0,
            height as u32,
            Some(buf.as_mut_ptr() as *mut c_void),
            &mut bmi,
            DIB_RGB_COLORS,
        )
    };

    unsafe {
        ReleaseDC(HWND(std::ptr::null_mut()), hdc);
    }

    if scan_lines == 0 {
        return None;
    }

    let all_alpha_zero = buf.chunks_exact(4).all(|px| px[3] == 0);
    if all_alpha_zero {
        let has_color = buf
            .chunks_exact(4)
            .any(|px| px[0] != 0 || px[1] != 0 || px[2] != 0);
        if !has_color {
            return None;
        }
        for px in buf.chunks_exact_mut(4) {
            let b = px[0];
            let g = px[1];
            let r = px[2];
            px[0] = r;
            px[1] = g;
            px[2] = b;
            px[3] = 255;
        }
    } else {
        let is_premultiplied = buf
            .chunks_exact(4)
            .all(|px| px[0] <= px[3] && px[1] <= px[3] && px[2] <= px[3]);

        for px in buf.chunks_exact_mut(4) {
            let mut b = px[0];
            let mut g = px[1];
            let mut r = px[2];
            let a = px[3];

            if is_premultiplied && a > 0 && a < 255 {
                let a16 = a as u16;
                let half = a16 / 2;
                b = ((b as u16 * 255 + half) / a16).min(255) as u8;
                g = ((g as u16 * 255 + half) / a16).min(255) as u8;
                r = ((r as u16 * 255 + half) / a16).min(255) as u8;
            }

            px[0] = r;
            px[1] = g;
            px[2] = b;
            px[3] = a;
        }
    }

    Some((width as u32, height as u32, buf))
}

fn score_app(app: &IndexedApp, query_lower: &str, recent_bonus: i32) -> Option<i32> {
    if query_lower.is_empty() {
        return Some(100 + recent_bonus);
    }

    let base = if app.name_lower == query_lower {
        1000
    } else if app.name_lower.starts_with(query_lower) {
        let len_diff = app
            .name_lower
            .chars()
            .count()
            .saturating_sub(query_lower.chars().count());
        850 - (len_diff.min(100) as i32)
    } else if word_prefix_match(&app.name_lower, query_lower) {
        720
    } else if acronym_match(&app.name_lower, query_lower) {
        650
    } else if app.name_lower.contains(query_lower) {
        520
    } else if app
        .keywords_lower
        .split_whitespace()
        .any(|kw| kw.starts_with(query_lower))
    {
        480
    } else if app.keywords_lower.contains(query_lower) {
        380
    } else if let Some(fuzzy) = fuzzy_subsequence_score(&app.name_lower, query_lower) {
        fuzzy
    } else {
        return None;
    };

    Some(base + recent_bonus)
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

fn launch_target(target: &LaunchTarget) -> Result<(), String> {
    #[cfg(windows)]
    {
        use windows::core::PCWSTR;
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::Shell::ShellExecuteW;
        use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

        let open_w = to_wide("open");
        let res = match target {
            LaunchTarget::Path(path) => {
                let path_w = to_wide(path);
                unsafe {
                    ShellExecuteW(
                        HWND(std::ptr::null_mut()),
                        PCWSTR(open_w.as_ptr()),
                        PCWSTR(path_w.as_ptr()),
                        PCWSTR::null(),
                        PCWSTR::null(),
                        SW_SHOWNORMAL,
                    )
                }
            }
            LaunchTarget::AppId(app_id) => {
                let explorer_w = to_wide("explorer.exe");
                let arg = format!("shell:AppsFolder\\{app_id}");
                let arg_w = to_wide(&arg);
                unsafe {
                    ShellExecuteW(
                        HWND(std::ptr::null_mut()),
                        PCWSTR(open_w.as_ptr()),
                        PCWSTR(explorer_w.as_ptr()),
                        PCWSTR(arg_w.as_ptr()),
                        PCWSTR::null(),
                        SW_SHOWNORMAL,
                    )
                }
            }
        };

        if (res.0 as isize) > 32 {
            Ok(())
        } else {
            Err(format!(
                "Failed to launch application (ShellExecuteW code {})",
                res.0 as isize
            ))
        }
    }

    #[cfg(not(windows))]
    {
        let _ = target;
        Err("Launching applications is only supported on Windows".to_string())
    }
}

#[tauri::command]
pub fn apps_search(
    state: State<'_, AppsState>,
    query: String,
    limit: Option<usize>,
) -> Vec<AppSearchResult> {
    let cfg = state.config.get().apps;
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

    let mut matches: Vec<(i32, &IndexedApp)> = guard
        .apps
        .iter()
        .filter_map(|app| {
            let recent_pos = guard.recent_ids.iter().position(|id| id == &app.id);
            let recent_bonus = match recent_pos {
                Some(pos) if is_empty => 900 - (pos as i32 * 10),
                Some(_) => 120,
                None => 0,
            };

            let best = variants
                .iter()
                .enumerate()
                .filter_map(|(idx, variant)| {
                    let penalty = if idx == 0 { 0 } else { -5 };
                    score_app(app, variant, recent_bonus).map(|s| s + penalty)
                })
                .max()?;

            Some((best, app))
        })
        .collect();

    matches.sort_by(|(sa, a), (sb, b)| sb.cmp(sa).then_with(|| a.name_lower.cmp(&b.name_lower)));
    matches.truncate(max_items);

    let icon_guard = state.icon_cache.read().ok();

    matches
        .into_iter()
        .map(|(score, app)| {
            let icon = icon_guard
                .as_ref()
                .and_then(|map| map.get(&app.id))
                .and_then(|v| v.clone());
            AppSearchResult {
                id: app.id.clone(),
                name: app.name.clone(),
                subtitle: app.subtitle.clone(),
                source: app.source.clone(),
                score,
                icon,
            }
        })
        .collect()
}

#[tauri::command]
pub async fn apps_get_icon(
    state: State<'_, AppsState>,
    id: String,
) -> Result<Option<String>, String> {
    if let Ok(guard) = state.icon_cache.read() {
        if let Some(cached) = guard.get(&id) {
            return Ok(cached.clone());
        }
    }

    let target = {
        let guard = state
            .inner
            .read()
            .map_err(|_| "Failed to lock apps index".to_string())?;
        guard
            .apps
            .iter()
            .find(|app| app.id == id)
            .map(|app| app.target.clone())
    };

    let Some(target) = target else {
        return Ok(None);
    };

    let (reply_tx, reply_rx) = mpsc::channel();
    state.icon_queue.enqueue_high(FetchIconJob {
        id,
        target,
        reply: reply_tx,
    });

    tauri::async_runtime::spawn_blocking(move || Ok(reply_rx.recv().ok().flatten()))
        .await
        .map_err(|e| format!("Icon task failed: {e}"))?
}

#[tauri::command]
pub fn apps_launch(state: State<'_, AppsState>, id: String) -> Result<(), String> {
    let target = {
        let guard = state
            .inner
            .read()
            .map_err(|_| "Failed to lock apps index".to_string())?;
        guard
            .apps
            .iter()
            .find(|app| app.id == id)
            .map(|app| app.target.clone())
            .ok_or_else(|| "Application not found in index".to_string())?
    };

    launch_target(&target)?;

    if let Ok(mut guard) = state.inner.write() {
        guard.recent_ids.retain(|existing| existing != &id);
        guard.recent_ids.insert(0, id);
        guard.recent_ids.truncate(RECENT_LIMIT);
    }

    Ok(())
}

#[tauri::command]
pub fn apps_refresh(state: State<'_, AppsState>) {
    spawn_index_refresh(state.inner().clone());
}
