pub mod core;
pub mod modules;

use crate::core::{
    commands, config::ConfigState, hotkey, registry::ModuleRegistry, tray, ui_server, window,
    window_effects,
};
use tauri::{Manager, RunEvent};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut registry = ModuleRegistry::new();
    modules::register_all(&mut registry);
    let config_state = ConfigState::load_or_init();
    let disk_ui_dir = if cfg!(debug_assertions) {
        None
    } else {
        ui_server::resolve_ui_dir(&config_state.get().core.ui_dir)
    };
    let protocol_root = disk_ui_dir.clone();
    let setup_ui_dir = disk_ui_dir.clone();

    let app = tauri::Builder::default()
        .register_uri_scheme_protocol("castui", move |_ctx, req| {
            ui_server::handle_protocol_request(protocol_root.as_deref(), req)
        })
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            window::show_launcher(app);
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(config_state)
        .manage(window::LauncherState::default())
        .manage(registry)
        .setup(|app| {
            let handle = app.handle();

            handle
                .state::<ModuleRegistry>()
                .init_all(handle)
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;

            let cfg = handle.state::<ConfigState>().get();
            let ui_info = if cfg!(debug_assertions) {
                ui_server::UiServerInfo {
                    mode: "dev".to_string(),
                    path: String::new(),
                    url: "http://localhost:1420".to_string(),
                }
            } else if let Some(root) = setup_ui_dir {
                let path_str = ui_server::normalize_display_path(&root);
                ui_server::start_watcher(handle, root);
                ui_server::UiServerInfo {
                    mode: "disk".to_string(),
                    path: path_str,
                    url: "http://castui.localhost".to_string(),
                }
            } else {
                ui_server::UiServerInfo::default()
            };
            handle.manage(ui_server::UiServerState::new(ui_info));

            if let Some(launcher) = handle.get_webview_window("launcher") {
                window_effects::apply_window_effects(&launcher);
                window::attach_window_events(&launcher);
                window::apply_window_config(handle, &cfg.core);
            }

            if let Err(err) = hotkey::apply_hotkey_config(handle, &cfg.core) {
                eprintln!("[cast-core] Global hotkey warning: {err}");
            }
            tray::setup_tray(handle)
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::core_hide_window,
            commands::core_get_ui_info,
            commands::core_reload_ui,
            commands::core_list_backend_modules,
            commands::core_get_config,
            commands::core_save_config,
            commands::core_reload_config,
            commands::core_open_config_file,
            commands::core_open_url,
            modules::apps::apps_search,
            modules::apps::apps_get_icon,
            modules::apps::apps_launch,
            modules::apps::apps_refresh,
            modules::steam::steam_search,
            modules::steam::steam_launch,
            modules::steam::steam_open_library,
            modules::steam::steam_open_store,
            modules::steam::steam_open_folder,
            modules::steam::steam_refresh,
            modules::windows_utils::winutils_run_action,
            modules::windows_utils::winutils_get_local_ip,
            modules::windows_utils::winutils_list_processes,
            modules::windows_utils::winutils_kill_process,
            modules::windows_utils::winutils_run_cmd,
        ])
        .build(tauri::generate_context!())
        .expect("Failed to build Keyline core application");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            app_handle.state::<ModuleRegistry>().shutdown_all();
        }
    });
}
