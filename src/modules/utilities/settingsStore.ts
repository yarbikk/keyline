import { useSyncExternalStore } from "react";

export interface UtilitiesSettings {
  calculator: boolean;
  converter: boolean;
  timeTools: boolean;
  colorTools: boolean;
  generators: boolean;
  textTools: boolean;
  quickTimers: boolean;
}

export const DEFAULT_UTILITIES_SETTINGS: UtilitiesSettings = {
  calculator: true,
  converter: true,
  timeTools: true,
  colorTools: true,
  generators: true,
  textTools: true,
  quickTimers: true,
};

const STORAGE_KEY = "cast:utilities-settings";

function loadSettings(): UtilitiesSettings {
  if (typeof window === "undefined") {
    return { ...DEFAULT_UTILITIES_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_UTILITIES_SETTINGS };
    }
    const parsed = JSON.parse(raw) as Partial<UtilitiesSettings>;
    return {
      calculator:
        typeof parsed.calculator === "boolean"
          ? parsed.calculator
          : DEFAULT_UTILITIES_SETTINGS.calculator,
      converter:
        typeof parsed.converter === "boolean"
          ? parsed.converter
          : DEFAULT_UTILITIES_SETTINGS.converter,
      timeTools:
        typeof parsed.timeTools === "boolean"
          ? parsed.timeTools
          : DEFAULT_UTILITIES_SETTINGS.timeTools,
      colorTools:
        typeof parsed.colorTools === "boolean"
          ? parsed.colorTools
          : DEFAULT_UTILITIES_SETTINGS.colorTools,
      generators:
        typeof parsed.generators === "boolean"
          ? parsed.generators
          : DEFAULT_UTILITIES_SETTINGS.generators,
      textTools:
        typeof parsed.textTools === "boolean"
          ? parsed.textTools
          : DEFAULT_UTILITIES_SETTINGS.textTools,
      quickTimers:
        typeof parsed.quickTimers === "boolean"
          ? parsed.quickTimers
          : DEFAULT_UTILITIES_SETTINGS.quickTimers,
    };
  } catch {
    return { ...DEFAULT_UTILITIES_SETTINGS };
  }
}

function saveSettings(settings: UtilitiesSettings): void {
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

class UtilitiesSettingsStore {
  private current: UtilitiesSettings = loadSettings();
  private listeners = new Set<Listener>();

  get = (): UtilitiesSettings => this.current;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  update(patch: Partial<UtilitiesSettings>): void {
    this.current = { ...this.current, ...patch };
    saveSettings(this.current);
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const utilitiesSettingsStore = new UtilitiesSettingsStore();

export function useUtilitiesSettings(): UtilitiesSettings {
  return useSyncExternalStore(
    utilitiesSettingsStore.subscribe,
    utilitiesSettingsStore.get,
    utilitiesSettingsStore.get,
  );
}
