import { moduleRegistry } from "../core/registry/moduleRegistry";
import { appsModule } from "./apps";
import { generalSettingsModule } from "./general-settings";
import { raycastLayoutModule } from "./appearance";
import { steamModule } from "./steam";
import { utilitiesModule } from "./utilities";
import { webSearchModule } from "./web-search";
import { windowsUtilitiesModule } from "./windows-utilities";

/**
 * Registers all built-in frontend modules.
 */
export function registerAllModules(): void {
  moduleRegistry.register(generalSettingsModule);
  moduleRegistry.register(webSearchModule);
  moduleRegistry.register(utilitiesModule);
  moduleRegistry.register(windowsUtilitiesModule);
  moduleRegistry.register(appsModule);
  moduleRegistry.register(steamModule);
  moduleRegistry.register(raycastLayoutModule);
}
