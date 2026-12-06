use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};

pub fn default_excluded_keywords() -> Vec<String> {
    vec![
        "uninstall",
        "unins000",
        "удалить",
        "удаление",
        "деинсталл",
        "readme",
        "help",
        "справка",
        "license",
        "лицензи",
        "manual",
        "documentation",
        "документац",
        "release notes",
        "changelog",
    ]
    .into_iter()
    .map(String::from)
    .collect()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct CoreConfig {
    pub window_width: u32,
    pub window_height: u32,
    pub top_offset_percent: f64,
    pub hotkey: String,
    pub hide_on_blur: bool,
    pub always_on_top: bool,
    pub monitor_mode: String,
    pub reset_on_open: bool,
    pub autostart: bool,
    pub modules_shortcut: String,
    pub actions_shortcut: String,
    pub ui_dir: String,
}

impl Default for CoreConfig {
    fn default() -> Self {
        Self {
            window_width: 750,
            window_height: 440,
            top_offset_percent: 22.0,
            hotkey: "Alt+Space".to_string(),
            hide_on_blur: true,
            always_on_top: true,
            monitor_mode: "cursor".to_string(),
            reset_on_open: true,
            autostart: false,
            modules_shortcut: "Ctrl+M".to_string(),
            actions_shortcut: "Ctrl+K".to_string(),
            ui_dir: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct AppsConfig {
    pub extra_dirs: Vec<String>,
    pub excluded_keywords: Vec<String>,
    pub max_results: usize,
    pub empty_query_limit: usize,
}

impl Default for AppsConfig {
    fn default() -> Self {
        Self {
            extra_dirs: Vec::new(),
            excluded_keywords: default_excluded_keywords(),
            max_results: 20,
            empty_query_limit: 6,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct SteamConfig {
    pub steam_path_override: String,
    pub extra_libraries: Vec<String>,
    pub max_results: usize,
    pub empty_query_limit: usize,
}

impl Default for SteamConfig {
    fn default() -> Self {
        Self {
            steam_path_override: String::new(),
            extra_libraries: Vec::new(),
            max_results: 20,
            empty_query_limit: 3,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct AppConfig {
    pub core: CoreConfig,
    pub apps: AppsConfig,
    pub steam: SteamConfig,
}

impl AppConfig {
    pub fn sanitized(mut self) -> Self {
        self.core.window_width = self.core.window_width.clamp(500, 1200);
        self.core.window_height = self.core.window_height.clamp(300, 800);
        if !self.core.top_offset_percent.is_finite() {
            self.core.top_offset_percent = 22.0;
        }
        self.core.top_offset_percent = self.core.top_offset_percent.clamp(5.0, 45.0);
        self.core.hotkey = self.core.hotkey.trim().to_string();
        self.core.monitor_mode = match self.core.monitor_mode.trim().to_lowercase().as_str() {
            "primary" => "primary".to_string(),
            _ => "cursor".to_string(),
        };
        let mod_sc = self.core.modules_shortcut.trim().to_string();
        self.core.modules_shortcut = if mod_sc.is_empty() {
            "Ctrl+M".to_string()
        } else {
            mod_sc
        };
        let act_sc = self.core.actions_shortcut.trim().to_string();
        self.core.actions_shortcut = if act_sc.is_empty() {
            "Ctrl+K".to_string()
        } else {
            act_sc
        };
        self.core.ui_dir = self.core.ui_dir.trim().to_string();

        self.apps.max_results = self.apps.max_results.min(100);
        self.apps.empty_query_limit = self.apps.empty_query_limit.min(100);
        self.apps.extra_dirs = self
            .apps
            .extra_dirs
            .into_iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();
        self.apps.excluded_keywords = self
            .apps
            .excluded_keywords
            .into_iter()
            .map(|s| s.trim().to_lowercase())
            .filter(|s| !s.is_empty())
            .collect();

        self.steam.steam_path_override = self.steam.steam_path_override.trim().to_string();
        self.steam.max_results = self.steam.max_results.min(100);
        self.steam.empty_query_limit = self.steam.empty_query_limit.min(100);
        self.steam.extra_libraries = self
            .steam
            .extra_libraries
            .into_iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();

        self
    }
}

#[derive(Clone)]
pub struct ConfigState {
    inner: Arc<RwLock<AppConfig>>,
    path: PathBuf,
}

impl ConfigState {
    pub fn load_or_init() -> Self {
        let path = resolve_config_path();
        let cfg = read_config_file(&path).unwrap_or_else(|| {
            let def = AppConfig::default();
            let _ = write_config_file(&path, &def);
            def
        });
        Self {
            inner: Arc::new(RwLock::new(cfg.sanitized())),
            path,
        }
    }

    pub fn get(&self) -> AppConfig {
        self.inner
            .read()
            .map(|g| g.clone())
            .unwrap_or_default()
    }

    pub fn update(&self, next: AppConfig) -> Result<AppConfig, String> {
        let clean = next.sanitized();
        write_config_file(&self.path, &clean)?;
        if let Ok(mut guard) = self.inner.write() {
            *guard = clean.clone();
        }
        Ok(clean)
    }

    pub fn reload_from_disk(&self) -> Result<AppConfig, String> {
        if !self.path.exists() {
            let current = self.get();
            write_config_file(&self.path, &current)?;
            return Ok(current);
        }
        let raw = fs::read_to_string(&self.path)
            .map_err(|e| format!("Failed to read config file: {e}"))?;
        let parsed: AppConfig = serde_json::from_str(&raw)
            .map_err(|e| format!("Invalid config JSON: {e}"))?;
        let clean = parsed.sanitized();
        if let Ok(mut guard) = self.inner.write() {
            *guard = clean.clone();
        }
        Ok(clean)
    }

    pub fn ensure_file(&self) -> Result<&Path, String> {
        if !self.path.exists() {
            write_config_file(&self.path, &self.get())?;
        }
        Ok(&self.path)
    }
}

fn resolve_config_path() -> PathBuf {
    if let Ok(appdata) = std::env::var("APPDATA") {
        let trimmed = appdata.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed).join("Cast").join("config.json");
        }
    }
    PathBuf::from("cast-config.json")
}

fn read_config_file(path: &Path) -> Option<AppConfig> {
    let raw = fs::read_to_string(path).ok()?;
    serde_json::from_str::<AppConfig>(&raw).ok()
}

fn write_config_file(path: &Path, config: &AppConfig) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create config directory: {e}"))?;
        }
    }
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Failed to serialize config: {e}"))?;
    fs::write(path, json).map_err(|e| format!("Failed to write config file: {e}"))
}
