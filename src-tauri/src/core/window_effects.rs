use tauri::WebviewWindow;

/// Configures native dark mode and disables Windows 11 DWM border/corner clipping
/// so transparent WebView2 corners and custom CSS strokes render cleanly.
pub fn apply_window_effects(window: &WebviewWindow) {
    #[cfg(windows)]
    {
        use std::ffi::c_void;
        use std::mem::size_of;
        use windows::Win32::Foundation::{BOOL, HWND};
        use windows::Win32::Graphics::Dwm::{
            DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_COLOR_NONE,
            DWMWA_USE_IMMERSIVE_DARK_MODE, DWMWA_WINDOW_CORNER_PREFERENCE,
            DWM_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND,
        };

        if let Ok(raw_hwnd) = window.hwnd() {
            let hwnd = HWND(raw_hwnd.0 as *mut c_void);
            unsafe {
                let dark = BOOL(1);
                let _ = DwmSetWindowAttribute(
                    hwnd,
                    DWMWA_USE_IMMERSIVE_DARK_MODE,
                    &dark as *const BOOL as *const c_void,
                    size_of::<BOOL>() as u32,
                );

                let border_none = DWMWA_COLOR_NONE;
                let _ = DwmSetWindowAttribute(
                    hwnd,
                    DWMWA_BORDER_COLOR,
                    &border_none as *const u32 as *const c_void,
                    size_of::<u32>() as u32,
                );

                let corner = DWMWCP_DONOTROUND;
                let _ = DwmSetWindowAttribute(
                    hwnd,
                    DWMWA_WINDOW_CORNER_PREFERENCE,
                    &corner as *const DWM_WINDOW_CORNER_PREFERENCE as *const c_void,
                    size_of::<DWM_WINDOW_CORNER_PREFERENCE>() as u32,
                );
            }
        }
    }

    #[cfg(not(windows))]
    {
        let _ = window;
    }
}
