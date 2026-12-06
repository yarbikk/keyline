use crate::core::autostart;
use crate::core::config::{AppConfig, ConfigState};
use crate::core::hotkey;
use crate::core::module_trait::ModuleMeta;
use crate::core::registry::ModuleRegistry;
use crate::core::ui_server::{self, UiServerInfo, UiServerState};
use crate::core::window;
use crate::modules::{apps, steam};
use tauri::{AppHandle, State};

#[tauri::command]
pub fn core_hide_window(app: AppHandle) {
    window::hide_launcher(&app);
}

#[tauri::command]
pub fn core_get_ui_info(state: State<'_, UiServerState>) -> UiServerInfo {
    state.get()
}

#[tauri::command]
pub fn core_reload_ui(app: AppHandle) {
    ui_server::reload_ui(&app);
}

#[tauri::command]
pub fn core_list_backend_modules(registry: State<'_, ModuleRegistry>) -> Vec<ModuleMeta> {
    registry.list_meta()
}

#[tauri::command]
pub fn core_get_config(state: State<'_, ConfigState>) -> AppConfig {
    state.get()
}

#[tauri::command]
pub fn core_save_config(
    app: AppHandle,
    state: State<'_, ConfigState>,
    config: AppConfig,
) -> Result<AppConfig, String> {
    let prev = state.get();
    let saved = state.update(config)?;

    if prev.core.hotkey != saved.core.hotkey {
        if let Err(err) = hotkey::apply_hotkey_config(&app, &saved.core) {
            let _ = state.update(prev.clone());
            let _ = hotkey::apply_hotkey_config(&app, &prev.core);
            return Err(err);
        }
    }

    if prev.core.autostart != saved.core.autostart {
        if let Err(err) = autostart::apply_autostart(saved.core.autostart) {
            let _ = state.update(prev);
            return Err(err);
        }
    }

    if prev.core.window_width != saved.core.window_width
        || prev.core.window_height != saved.core.window_height
        || prev.core.top_offset_percent != saved.core.top_offset_percent
        || prev.core.always_on_top != saved.core.always_on_top
        || prev.core.monitor_mode != saved.core.monitor_mode
    {
        window::apply_window_config(&app, &saved.core);
    }

    if prev.apps.extra_dirs != saved.apps.extra_dirs
        || prev.apps.excluded_keywords != saved.apps.excluded_keywords
    {
        apps::trigger_refresh_from_handle(&app);
    }

    if prev.steam.steam_path_override != saved.steam.steam_path_override
        || prev.steam.extra_libraries != saved.steam.extra_libraries
    {
        steam::trigger_refresh_from_handle(&app);
    }

    Ok(saved)
}

#[tauri::command]
pub fn core_reload_config(
    app: AppHandle,
    state: State<'_, ConfigState>,
) -> Result<AppConfig, String> {
    let loaded = state.reload_from_disk()?;
    hotkey::apply_hotkey_config(&app, &loaded.core)?;
    let _ = autostart::apply_autostart(loaded.core.autostart);
    window::apply_window_config(&app, &loaded.core);
    apps::trigger_refresh_from_handle(&app);
    steam::trigger_refresh_from_handle(&app);
    Ok(loaded)
}

#[cfg(windows)]
fn shell_open_target(target: &std::ffi::OsStr) -> Result<(), String> {
    use std::iter::once;
    use std::os::windows::ffi::OsStrExt;
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let open_w: Vec<u16> = std::ffi::OsStr::new("open")
        .encode_wide()
        .chain(once(0))
        .collect();
    let target_w: Vec<u16> = target.encode_wide().chain(once(0)).collect();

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
            "Failed to open target (ShellExecuteW code {})",
            res.0 as isize
        ))
    }
}

#[tauri::command]
pub fn core_open_config_file(state: State<'_, ConfigState>) -> Result<(), String> {
    let path = state.ensure_file()?;

    #[cfg(windows)]
    {
        shell_open_target(path.as_os_str())
    }

    #[cfg(not(windows))]
    {
        let _ = path;
        Err("Opening config file is only supported on Windows".to_string())
    }
}

#[tauri::command]
pub fn core_open_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("Only http:// and https:// URLs are allowed".to_string());
    }

    #[cfg(windows)]
    {
        shell_open_target(std::ffi::OsStr::new(trimmed))
    }

    #[cfg(not(windows))]
    {
        Err("Opening URLs is only supported on Windows".to_string())
    }
}
