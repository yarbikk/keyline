import { invoke } from "@tauri-apps/api/core";

export interface BackendModuleMeta {
  id: string;
  name: string;
  version: string;
}

export type MonitorMode = "cursor" | "primary";

export interface CoreConfig {
  windowWidth: number;
  windowHeight: number;
  topOffsetPercent: number;
  hotkey: string;
  hideOnBlur: boolean;
  alwaysOnTop: boolean;
  monitorMode: MonitorMode;
  resetOnOpen: boolean;
  autostart: boolean;
  modulesShortcut: string;
  actionsShortcut: string;
  uiDir: string;
}

export interface AppsConfig {
  extraDirs: string[];
  excludedKeywords: string[];
  maxResults: number;
  emptyQueryLimit: number;
}

export interface SteamConfig {
  steamPathOverride: string;
  extraLibraries: string[];
  maxResults: number;
  emptyQueryLimit: number;
}

export interface AppConfig {
  core: CoreConfig;
  apps: AppsConfig;
  steam: SteamConfig;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  core: {
    windowWidth: 750,
    windowHeight: 440,
    topOffsetPercent: 22,
    hotkey: "Alt+Space",
    hideOnBlur: true,
    alwaysOnTop: true,
    monitorMode: "cursor",
    resetOnOpen: true,
    autostart: false,
    modulesShortcut: "Ctrl+M",
    actionsShortcut: "Ctrl+K",
    uiDir: "",
  },
  apps: {
    extraDirs: [],
    excludedKeywords: [
      "uninstall",
      "unins000",
      "удалить",
      "удаление",
      "деинсталл",
      "readme",
      "help",
      "справка",
      "license",
      "лицензи",
      "manual",
      "documentation",
      "документац",
      "release notes",
      "changelog",
    ],
    maxResults: 20,
    emptyQueryLimit: 6,
  },
  steam: {
    steamPathOverride: "",
    extraLibraries: [],
    maxResults: 20,
    emptyQueryLimit: 3,
  },
};

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function hideLauncherWindow(): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  await invoke("core_hide_window");
}

export async function listBackendModules(): Promise<BackendModuleMeta[]> {
  if (!isTauriRuntime()) {
    return [];
  }
  return invoke<BackendModuleMeta[]>("core_list_backend_modules");
}

export async function getAppConfig(): Promise<AppConfig> {
  if (!isTauriRuntime()) {
    return DEFAULT_APP_CONFIG;
  }
  return invoke<AppConfig>("core_get_config");
}

export async function saveAppConfig(config: AppConfig): Promise<AppConfig> {
  if (!isTauriRuntime()) {
    window.dispatchEvent(
      new CustomEvent("cast:config-updated", { detail: config }),
    );
    return config;
  }
  const saved = await invoke<AppConfig>("core_save_config", { config });
  window.dispatchEvent(new CustomEvent("cast:config-updated", { detail: saved }));
  return saved;
}

export async function reloadAppConfig(): Promise<AppConfig> {
  if (!isTauriRuntime()) {
    return DEFAULT_APP_CONFIG;
  }
  const loaded = await invoke<AppConfig>("core_reload_config");
  window.dispatchEvent(
    new CustomEvent("cast:config-updated", { detail: loaded }),
  );
  return loaded;
}

export async function openConfigFile(): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  await invoke("core_open_config_file");
}

export interface UiServerInfo {
  mode: "disk" | "dev" | "embedded";
  path: string;
  url: string;
}

export async function getUiInfo(): Promise<UiServerInfo> {
  if (!isTauriRuntime()) {
    return { mode: "dev", path: "", url: window.location.origin };
  }
  return invoke<UiServerInfo>("core_get_ui_info");
}

export async function reloadUi(): Promise<void> {
  if (!isTauriRuntime()) {
    window.location.reload();
    return;
  }
  await invoke("core_reload_ui");
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!isTauriRuntime()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  await invoke("core_open_url", { url });
}
