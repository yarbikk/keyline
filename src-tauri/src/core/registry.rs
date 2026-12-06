use crate::core::module_trait::{CastModule, ModuleMeta};
use tauri::AppHandle;

/// Central registry holding all compiled backend modules.
#[derive(Default)]
pub struct ModuleRegistry {
    modules: Vec<Box<dyn CastModule>>,
}

impl ModuleRegistry {
    pub fn new() -> Self {
        Self {
            modules: Vec::new(),
        }
    }

    #[allow(dead_code)]
    pub fn register(&mut self, module: Box<dyn CastModule>) {
        self.modules.push(module);
    }

    pub fn init_all(&self, app: &AppHandle) -> Result<(), String> {
        for module in &self.modules {
            module.init(app)?;
        }
        Ok(())
    }

    pub fn shutdown_all(&self) {
        for module in self.modules.iter().rev() {
            module.shutdown();
        }
    }

    pub fn list_meta(&self) -> Vec<ModuleMeta> {
        self.modules
            .iter()
            .map(|m| ModuleMeta {
                id: m.id().to_string(),
                name: m.name().to_string(),
                version: m.version().to_string(),
            })
            .collect()
    }
}
