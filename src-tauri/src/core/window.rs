use crate::core::config::{ConfigState, CoreConfig};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, LogicalSize, Manager, WebviewWindow, WindowEvent};

/// Tracks launcher window timing to prevent immediate blur-hide flicker after showing.
pub struct LauncherState {
    pub last_shown: Mutex<Option<Instant>>,
}

impl Default for LauncherState {
    fn default() -> Self {
        Self {
            last_shown: Mutex::new(None),
        }
    }
}

/// Centers the window horizontally and places it `top_offset_percent`% from the top of the chosen monitor.
fn position_window(
    window: &WebviewWindow,
    top_offset_percent: f64,
    monitor_mode: &str,
    always_on_top: bool,
) {
    #[cfg(windows)]
    {
        use std::ffi::c_void;
        use std::mem::size_of;
        use windows::Win32::Foundation::{HWND, POINT, RECT};
        use windows::Win32::Graphics::Gdi::{
            GetMonitorInfoW, MonitorFromPoint, MONITORINFO, MONITOR_DEFAULTTONEAREST,
            MONITOR_DEFAULTTOPRIMARY,
        };
        use windows::Win32::UI::WindowsAndMessaging::{
            GetCursorPos, SetWindowPos, HWND_NOTOPMOST, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOSIZE,
        };

        let Ok(raw_hwnd) = window.hwnd() else {
            return;
        };
        let Ok(outer) = window.outer_size() else {
            return;
        };
        let phys_w = outer.width as i32;
        let phys_h = outer.height as i32;

        let offset_ratio = (top_offset_percent.clamp(5.0, 45.0)) / 100.0;

        unsafe {
            let monitor = if monitor_mode == "primary" {
                MonitorFromPoint(POINT { x: 0, y: 0 }, MONITOR_DEFAULTTOPRIMARY)
            } else {
                let mut pt = POINT::default();
                let _ = GetCursorPos(&mut pt);
                MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST)
            };

            let mut mi = MONITORINFO {
                cbSize: size_of::<MONITORINFO>() as u32,
                ..Default::default()
            };
            if !GetMonitorInfoW(monitor, &mut mi).as_bool() {
                return;
            }
            let work: RECT = mi.rcWork;
            let work_w = work.right - work.left;
            let work_h = work.bottom - work.top;

            let x = work.left + (work_w - phys_w) / 2;
            let y = work.top
                + ((work_h as f64 * offset_ratio).round() as i32).min((work_h - phys_h).max(0));

            let hwnd = HWND(raw_hwnd.0 as *mut c_void);
            let insert_after = if always_on_top {
                HWND_TOPMOST
            } else {
                HWND_NOTOPMOST
            };
            let _ = SetWindowPos(hwnd, insert_after, x, y, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
        }
    }

    #[cfg(not(windows))]
    {
        let _ = (top_offset_percent, monitor_mode, always_on_top);
        let _ = window.center();
    }
}

pub fn apply_window_config(app: &AppHandle, core_cfg: &CoreConfig) {
    let Some(window) = app.get_webview_window("launcher") else {
        return;
    };

    let _ = window.set_always_on_top(core_cfg.always_on_top);
    let _ = window.set_size(LogicalSize::new(
        core_cfg.window_width as f64,
        core_cfg.window_height as f64,
    ));
    position_window(
        &window,
        core_cfg.top_offset_percent,
        &core_cfg.monitor_mode,
        core_cfg.always_on_top,
    );
}

pub fn show_launcher(app: &AppHandle) {
    let Some(window) = app.get_webview_window("launcher") else {
        return;
    };

    if let Some(state) = app.try_state::<LauncherState>() {
        if let Ok(mut guard) = state.last_shown.lock() {
            *guard = Some(Instant::now());
        }
    }

    let core_cfg = app
        .try_state::<ConfigState>()
        .map(|s| s.get().core)
        .unwrap_or_default();

    let _ = window.set_always_on_top(core_cfg.always_on_top);
    position_window(
        &window,
        core_cfg.top_offset_percent,
        &core_cfg.monitor_mode,
        core_cfg.always_on_top,
    );
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();

    #[cfg(windows)]
    if let Ok(raw_hwnd) = window.hwnd() {
        use std::ffi::c_void;
        use windows::Win32::Foundation::HWND;
        use windows::Win32::System::Threading::{AttachThreadInput, GetCurrentThreadId};
        use windows::Win32::UI::WindowsAndMessaging::{
            BringWindowToTop, GetForegroundWindow, GetWindowThreadProcessId, SetForegroundWindow,
        };
        unsafe {
            let hwnd = HWND(raw_hwnd.0 as *mut c_void);
            let fg = GetForegroundWindow();
            let current_tid = GetCurrentThreadId();
            let fg_tid = if !fg.0.is_null() {
                GetWindowThreadProcessId(fg, None)
            } else {
                0
            };

            let attached = fg_tid != 0 && fg_tid != current_tid && AttachThreadInput(current_tid, fg_tid, true).as_bool();
            let _ = SetForegroundWindow(hwnd);
            let _ = BringWindowToTop(hwnd);
            if attached {
                let _ = AttachThreadInput(current_tid, fg_tid, false);
            }
        }
    }

    let _ = window.emit("core:shown", ());
}

pub fn hide_launcher(app: &AppHandle) {
    let Some(window) = app.get_webview_window("launcher") else {
        return;
    };
    let _ = window.hide();
    let _ = window.emit("core:hidden", ());
}

pub fn toggle_launcher(app: &AppHandle) {
    let Some(window) = app.get_webview_window("launcher") else {
        return;
    };
    if window.is_visible().unwrap_or(false) {
        hide_launcher(app);
    } else {
        show_launcher(app);
    }
}

pub fn attach_window_events(window: &WebviewWindow) {
    let app = window.app_handle().clone();
    window.on_window_event(move |event| {
        if let WindowEvent::Focused(false) = event {
            let hide_on_blur = app
                .try_state::<ConfigState>()
                .map(|s| s.get().core.hide_on_blur)
                .unwrap_or(true);

            if !hide_on_blur {
                return;
            }

            let recently_shown = app
                .try_state::<LauncherState>()
                .and_then(|s| s.last_shown.lock().ok().and_then(|g| *g))
                .map(|t| t.elapsed() < Duration::from_millis(200))
                .unwrap_or(false);

            if !recently_shown {
                hide_launcher(&app);
            }
        }
    });
}
