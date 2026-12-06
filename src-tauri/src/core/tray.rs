use crate::core::{ui_server, window};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::AppHandle;

pub fn setup_tray(app: &AppHandle) -> Result<(), String> {
    let toggle_item = MenuItem::with_id(app, "toggle", "Show / Hide Keyline", true, None::<&str>)
        .map_err(|e| e.to_string())?;
    let reload_item = MenuItem::with_id(app, "reload-ui", "Reload UI", true, None::<&str>)
        .map_err(|e| e.to_string())?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)
        .map_err(|e| e.to_string())?;
    let menu = Menu::with_items(app, &[&toggle_item, &reload_item, &quit_item])
        .map_err(|e| e.to_string())?;

    let mut builder = TrayIconBuilder::with_id("cast-core-tray")
        .menu(&menu)
        .tooltip("Keyline")
        .show_menu_on_left_click(false)
        .on_menu_event(|app_handle, event| match event.id.as_ref() {
            "toggle" => window::toggle_launcher(app_handle),
            "reload-ui" => ui_server::reload_ui(app_handle),
            "quit" => app_handle.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                window::toggle_launcher(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder.build(app).map_err(|e| e.to_string())?;
    Ok(())
}
