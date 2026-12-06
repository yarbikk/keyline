use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};
use std::time::Duration;
use tauri::{http, AppHandle, Manager};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UiServerInfo {
    pub mode: String,
    pub path: String,
    pub url: String,
}

impl Default for UiServerInfo {
    fn default() -> Self {
        Self {
            mode: "embedded".to_string(),
            path: String::new(),
            url: String::new(),
        }
    }
}

#[derive(Clone)]
pub struct UiServerState {
    inner: Arc<RwLock<UiServerInfo>>,
}

impl UiServerState {
    pub fn new(info: UiServerInfo) -> Self {
        Self {
            inner: Arc::new(RwLock::new(info)),
        }
    }

    pub fn get(&self) -> UiServerInfo {
        self.inner.read().map(|g| g.clone()).unwrap_or_default()
    }
}

fn has_disk_ui(dir: &Path) -> bool {
    dir.join("index.html").is_file() && dir.join("assets").join("app.js").is_file()
}

pub fn normalize_display_path(path: &Path) -> String {
    let s = path.to_string_lossy().to_string();
    s.strip_prefix(r"\\?\").unwrap_or(&s).to_string()
}

pub fn resolve_ui_dir(override_dir: &str) -> Option<PathBuf> {
    let trimmed = override_dir.trim();
    if !trimmed.is_empty() {
        let custom = PathBuf::from(trimmed);
        if has_disk_ui(&custom) {
            return fs::canonicalize(&custom).ok().or(Some(custom));
        }
    }

    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            let sibling_ui = exe_dir.join("ui");
            if has_disk_ui(&sibling_ui) {
                return fs::canonicalize(&sibling_ui).ok().or(Some(sibling_ui));
            }

            if let Some(workspace_root) = exe_dir
                .parent()
                .and_then(|p| p.parent())
                .and_then(|p| p.parent())
            {
                let workspace_dist = workspace_root.join("dist");
                if has_disk_ui(&workspace_dist) {
                    return fs::canonicalize(&workspace_dist).ok().or(Some(workspace_dist));
                }
            }
        }
    }

    if let Ok(cwd) = std::env::current_dir() {
        let cwd_dist = cwd.join("dist");
        if has_disk_ui(&cwd_dist) {
            return fs::canonicalize(&cwd_dist).ok().or(Some(cwd_dist));
        }
    }

    None
}

pub fn handle_protocol_request(
    root: Option<&Path>,
    request: http::Request<Vec<u8>>,
) -> http::Response<Vec<u8>> {
    if request.method() == http::Method::OPTIONS {
        return http::Response::builder()
            .status(204)
            .header("Access-Control-Allow-Origin", "*")
            .header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
            .header("Access-Control-Allow-Headers", "*")
            .body(Vec::new())
            .unwrap_or_default();
    }

    let Some(root_dir) = root else {
        return http::Response::builder()
            .status(404)
            .header("Access-Control-Allow-Origin", "*")
            .body(b"No disk UI configured".to_vec())
            .unwrap_or_default();
    };

    let rel = request.uri().path().trim_start_matches('/');
    let mut candidate = if rel.is_empty() {
        root_dir.join("index.html")
    } else {
        let mut p = root_dir.to_path_buf();
        for seg in rel.split('/') {
            if seg.is_empty() || seg == "." || seg == ".." || seg.contains('\\') {
                continue;
            }
            p.push(seg);
        }
        p
    };

    if !candidate.is_file() {
        return http::Response::builder()
            .status(404)
            .header("Access-Control-Allow-Origin", "*")
            .body(b"Not Found".to_vec())
            .unwrap_or_default();
    }

    let Ok(canon_file) = fs::canonicalize(&candidate) else {
        return http::Response::builder()
            .status(404)
            .header("Access-Control-Allow-Origin", "*")
            .body(b"Not Found".to_vec())
            .unwrap_or_default();
    };

    if !canon_file.starts_with(root_dir) {
        return http::Response::builder()
            .status(403)
            .header("Access-Control-Allow-Origin", "*")
            .body(b"Forbidden".to_vec())
            .unwrap_or_default();
    }

    candidate = canon_file;
    let Ok(body) = fs::read(&candidate) else {
        return http::Response::builder()
            .status(500)
            .header("Access-Control-Allow-Origin", "*")
            .body(b"Failed to read UI asset".to_vec())
            .unwrap_or_default();
    };

    let mime = content_type_for(&candidate);
    let payload = if request.method() == http::Method::HEAD {
        Vec::new()
    } else {
        body
    };

    http::Response::builder()
        .status(200)
        .header("Content-Type", mime)
        .header("Access-Control-Allow-Origin", "*")
        .header("Cache-Control", "no-store, must-revalidate")
        .body(payload)
        .unwrap_or_default()
}

pub fn start_watcher(app: &AppHandle, root: PathBuf) {
    let app_handle = app.clone();
    let _ = std::thread::Builder::new()
        .name("cast-ui-watcher".to_string())
        .spawn(move || watch_loop(app_handle, root));
}

pub fn reload_ui(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("launcher") {
        let _ = window.eval("window.location.reload()");
    }
}

fn watch_loop(app: AppHandle, root: PathBuf) {
    let index_path = root.join("index.html");
    let mut last_mtime = index_path.metadata().and_then(|m| m.modified()).ok();

    loop {
        std::thread::sleep(Duration::from_millis(1500));
        let current_mtime = index_path.metadata().and_then(|m| m.modified()).ok();
        if current_mtime.is_some() && current_mtime != last_mtime {
            last_mtime = current_mtime;
            std::thread::sleep(Duration::from_millis(250));
            reload_ui(&app);
        }
    }
}

fn content_type_for(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .as_deref()
    {
        Some("html") => "text/html; charset=utf-8",
        Some("js") | Some("mjs") => "application/javascript; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("ico") => "image/x-icon",
        Some("json") => "application/json; charset=utf-8",
        Some("woff2") => "font/woff2",
        Some("wasm") => "application/wasm",
        _ => "application/octet-stream",
    }
}
