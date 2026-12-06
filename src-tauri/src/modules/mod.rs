pub mod apps;
pub mod steam;
pub mod windows_utils;

use crate::core::registry::ModuleRegistry;

/// Registers all compiled backend feature modules.
pub fn register_all(registry: &mut ModuleRegistry) {
    registry.register(Box::new(apps::AppsModule));
    registry.register(Box::new(steam::SteamModule));
    registry.register(Box::new(windows_utils::WindowsUtilsModule));
}
