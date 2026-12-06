use serde::Serialize;
use tauri::AppHandle;

/// Metadata exposed by each registered backend module.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModuleMeta {
    pub id: String,
    pub name: String,
    pub version: String,
}

/// Strict lifecycle contract that every backend feature module implements.
pub trait CastModule: Send + Sync {
    fn id(&self) -> &'static str;
    fn name(&self) -> &'static str;
    fn version(&self) -> &'static str;

    /// Called once during application startup before the launcher is ready.
    fn init(&self, _app: &AppHandle) -> Result<(), String> {
        Ok(())
    }

    /// Called during application exit for clean teardown.
    fn shutdown(&self) {}
}
