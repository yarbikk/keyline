import { useSyncExternalStore } from "react";

export interface WindowsUtilitiesSettings {
  systemTools: boolean;
  powerActions: boolean;
  quickFolders: boolean;
  processKiller: boolean;
  cmdRunner: boolean;
}

export const DEFAULT_WINDOWS_UTILITIES_SETTINGS: WindowsUtilitiesSettings = {
  systemTools: true,
  powerActions: true,
  quickFolders: true,
  processKiller: true,
  cmdRunner: true,
};

const STORAGE_KEY = "keyline:windows-utilities-settings";

function loadSettings(): WindowsUtilitiesSettings {
  if (typeof window === "undefined") {
    return { ...DEFAULT_WINDOWS_UTILITIES_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_WINDOWS_UTILITIES_SETTINGS };
    }
    const parsed = JSON.parse(raw) as Partial<WindowsUtilitiesSettings>;
    return {
      systemTools:
        typeof parsed.systemTools === "boolean"
          ? parsed.systemTools
          : DEFAULT_WINDOWS_UTILITIES_SETTINGS.systemTools,
      powerActions:
        typeof parsed.powerActions === "boolean"
          ? parsed.powerActions
          : DEFAULT_WINDOWS_UTILITIES_SETTINGS.powerActions,
      quickFolders:
        typeof parsed.quickFolders === "boolean"
          ? parsed.quickFolders
          : DEFAULT_WINDOWS_UTILITIES_SETTINGS.quickFolders,
      processKiller:
        typeof parsed.processKiller === "boolean"
          ? parsed.processKiller
          : DEFAULT_WINDOWS_UTILITIES_SETTINGS.processKiller,
      cmdRunner:
        typeof parsed.cmdRunner === "boolean"
          ? parsed.cmdRunner
          : DEFAULT_WINDOWS_UTILITIES_SETTINGS.cmdRunner,
    };
  } catch {
    return { ...DEFAULT_WINDOWS_UTILITIES_SETTINGS };
  }
}

function saveSettings(settings: WindowsUtilitiesSettings): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage write errors
  }
}

type Listener = () => void;

class WindowsUtilitiesSettingsStore {
  private current: WindowsUtilitiesSettings = loadSettings();
  private listeners = new Set<Listener>();

  get = (): WindowsUtilitiesSettings => this.current;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  update(patch: Partial<WindowsUtilitiesSettings>): void {
    this.current = { ...this.current, ...patch };
    saveSettings(this.current);
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const windowsUtilitiesSettingsStore = new WindowsUtilitiesSettingsStore();

export function useWindowsUtilitiesSettings(): WindowsUtilitiesSettings {
  return useSyncExternalStore(
    windowsUtilitiesSettingsStore.subscribe,
    windowsUtilitiesSettingsStore.get,
    windowsUtilitiesSettingsStore.get,
  );
}
