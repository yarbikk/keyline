import { useSyncExternalStore } from "react";

export interface RaycastThemeConfig {
  // Window & Surfaces
  windowBg: string;
  windowOpacity: number;
  windowRadius: number;
  windowBorderColor: string;
  windowBorderOpacity: number;
  windowBorderWidth: number;
  footerBg: string;
  footerOpacity: number;
  dividerColor: string;
  dividerOpacity: number;
  dividerWidth: number;

  // Rows, Icons & Badges
  rowSelectedBg: string;
  rowSelectedOpacity: number;
  rowSelectedBorderColor: string;
  rowSelectedBorderOpacity: number;
  rowSelectedBorderWidth: number;
  rowRadius: number;
  rowHeight: number;
  rowGap: number;
  iconSize: number;
  iconRadius: number;
  badgeBg: string;
  badgeText: string;
  badgeRadius: number;

  // Typography & Colors
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  sectionHeaderColor: string;
  accessoryColor: string;
  searchFontSize: number;
  titleFontSize: number;
  subtitleFontSize: number;
  sectionFontSize: number;

  // Layout, Visibility & Keycaps
  headerHeight: number;
  footerHeight: number;
  bodyPaddingX: number;
  showWelcomeBanner: boolean;
  showIcons: boolean;
  showSubtitles: boolean;
  showAccessories: boolean;
  showFooter: boolean;
  kbdBg: string;
  kbdBorderColor: string;
  kbdBorderWidth: number;
  kbdRadius: number;
}

export const DEFAULT_RAYCAST_THEME: RaycastThemeConfig = {
  windowBg: "#2b2c2e",
  windowOpacity: 0.96,
  windowRadius: 12,
  windowBorderColor: "#ffffff",
  windowBorderOpacity: 0.08,
  windowBorderWidth: 1,
  footerBg: "#262729",
  footerOpacity: 1,
  dividerColor: "#3c3d40",
  dividerOpacity: 1,
  dividerWidth: 1,

  rowSelectedBg: "#505154",
  rowSelectedOpacity: 1,
  rowSelectedBorderColor: "#ffffff",
  rowSelectedBorderOpacity: 0,
  rowSelectedBorderWidth: 0,
  rowRadius: 8,
  rowHeight: 38,
  rowGap: 2,
  iconSize: 22,
  iconRadius: 5,
  badgeBg: "#2c4959",
  badgeText: "#67c5f5",
  badgeRadius: 999,

  textPrimary: "#f3f4f6",
  textSecondary: "#b6b8bc",
  textMuted: "#9a9ca1",
  sectionHeaderColor: "#c4c6ca",
  accessoryColor: "#c8cacd",
  searchFontSize: 18,
  titleFontSize: 14,
  subtitleFontSize: 13.5,
  sectionFontSize: 12,

  headerHeight: 58,
  footerHeight: 42,
  bodyPaddingX: 8,
  showWelcomeBanner: true,
  showIcons: true,
  showSubtitles: true,
  showAccessories: true,
  showFooter: true,
  kbdBg: "#353639",
  kbdBorderColor: "#56575b",
  kbdBorderWidth: 1,
  kbdRadius: 5,
};

export interface RaycastThemePreset {
  id: string;
  label: string;
  patch: Partial<RaycastThemeConfig>;
}

export const RAYCAST_THEME_PRESETS: RaycastThemePreset[] = [
  {
    id: "raycast",
    label: "Raycast",
    patch: DEFAULT_RAYCAST_THEME,
  },
  {
    id: "frosted",
    label: "Frosted Glass",
    patch: {
      ...DEFAULT_RAYCAST_THEME,
      windowBg: "#1a1b20",
      windowOpacity: 0.72,
      windowRadius: 14,
      windowBorderColor: "#ffffff",
      windowBorderOpacity: 0.14,
      footerBg: "#141519",
      footerOpacity: 0.65,
      dividerColor: "#ffffff",
      dividerOpacity: 0.1,
      rowSelectedBg: "#ffffff",
      rowSelectedOpacity: 0.12,
      rowSelectedBorderColor: "#ffffff",
      rowSelectedBorderOpacity: 0.12,
      rowSelectedBorderWidth: 1,
      kbdBg: "#2b2d35",
      kbdBorderColor: "#484b57",
    },
  },
  {
    id: "oled",
    label: "OLED Pitch",
    patch: {
      ...DEFAULT_RAYCAST_THEME,
      windowBg: "#09090b",
      windowOpacity: 0.98,
      windowBorderColor: "#27272a",
      windowBorderOpacity: 1,
      footerBg: "#050507",
      footerOpacity: 1,
      dividerColor: "#27272a",
      dividerOpacity: 1,
      rowSelectedBg: "#1c1c21",
      rowSelectedOpacity: 1,
      rowSelectedBorderColor: "#3f3f46",
      rowSelectedBorderOpacity: 1,
      rowSelectedBorderWidth: 1,
      kbdBg: "#18181b",
      kbdBorderColor: "#3f3f46",
    },
  },
  {
    id: "nord",
    label: "Nord Frost",
    patch: {
      ...DEFAULT_RAYCAST_THEME,
      windowBg: "#2e3440",
      windowOpacity: 0.95,
      windowBorderColor: "#88c0d0",
      windowBorderOpacity: 0.22,
      footerBg: "#242933",
      footerOpacity: 0.98,
      dividerColor: "#434c5e",
      dividerOpacity: 1,
      rowSelectedBg: "#434c5e",
      rowSelectedOpacity: 1,
      rowSelectedBorderColor: "#88c0d0",
      rowSelectedBorderOpacity: 0.35,
      rowSelectedBorderWidth: 1,
      textPrimary: "#eceff4",
      textSecondary: "#d8dee9",
      textMuted: "#8fbcbb",
      sectionHeaderColor: "#88c0d0",
      accessoryColor: "#81a1c1",
      badgeBg: "#3b4252",
      badgeText: "#88c0d0",
      kbdBg: "#3b4252",
      kbdBorderColor: "#4c566a",
    },
  },
  {
    id: "compact",
    label: "Compact Sharp",
    patch: {
      ...DEFAULT_RAYCAST_THEME,
      windowRadius: 4,
      rowRadius: 3,
      iconRadius: 3,
      kbdRadius: 3,
      badgeRadius: 4,
      headerHeight: 46,
      footerHeight: 34,
      rowHeight: 32,
      rowGap: 1,
      bodyPaddingX: 6,
      searchFontSize: 15,
      titleFontSize: 13,
      subtitleFontSize: 12,
      sectionFontSize: 11,
      showWelcomeBanner: false,
    },
  },
];

const STORAGE_KEY = "cast:raycast-layout-theme";

export function hexToRgba(hex: string, opacity: number): string {
  const clamped = Math.max(0, Math.min(1, opacity));
  const clean = hex.trim().replace(/^#/, "");
  let r = 43;
  let g = 44;
  let b = 46;

  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  }

  return `rgba(${r}, ${g}, ${b}, ${Number(clamped.toFixed(3))})`;
}

function sanitizeConfig(raw: unknown): RaycastThemeConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_RAYCAST_THEME };
  }
  const input = raw as Record<string, unknown>;
  const result: Record<string, string | number | boolean> = {
    ...DEFAULT_RAYCAST_THEME,
  };

  for (const key of Object.keys(
    DEFAULT_RAYCAST_THEME,
  ) as (keyof RaycastThemeConfig)[]) {
    const defVal = DEFAULT_RAYCAST_THEME[key];
    const candidate = input[key];
    if (typeof defVal === "string" && typeof candidate === "string") {
      result[key] = candidate;
    } else if (
      typeof defVal === "number" &&
      typeof candidate === "number" &&
      Number.isFinite(candidate)
    ) {
      result[key] = candidate;
    } else if (typeof defVal === "boolean" && typeof candidate === "boolean") {
      result[key] = candidate;
    }
  }

  return result as unknown as RaycastThemeConfig;
}

function loadTheme(): RaycastThemeConfig {
  if (typeof window === "undefined") {
    return { ...DEFAULT_RAYCAST_THEME };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_RAYCAST_THEME };
    }
    return sanitizeConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_RAYCAST_THEME };
  }
}

function saveTheme(config: RaycastThemeConfig): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage write errors
  }
}

type Listener = () => void;

class RaycastThemeStore {
  private current: RaycastThemeConfig = loadTheme();
  private listeners = new Set<Listener>();

  get = (): RaycastThemeConfig => {
    return this.current;
  };

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  update(patch: Partial<RaycastThemeConfig>): void {
    this.current = sanitizeConfig({ ...this.current, ...patch });
    saveTheme(this.current);
    this.emit();
  }

  applyPreset(presetId: string): void {
    const preset = RAYCAST_THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) {
      return;
    }
    this.current = sanitizeConfig({ ...DEFAULT_RAYCAST_THEME, ...preset.patch });
    saveTheme(this.current);
    this.emit();
  }

  reset(): void {
    this.current = { ...DEFAULT_RAYCAST_THEME };
    saveTheme(this.current);
    this.emit();
  }

  importJson(raw: string): boolean {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return false;
      }
      this.current = sanitizeConfig(parsed);
      saveTheme(this.current);
      this.emit();
      return true;
    } catch {
      return false;
    }
  }

  exportJson(): string {
    return JSON.stringify(this.current, null, 2);
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const raycastThemeStore = new RaycastThemeStore();

export function useRaycastTheme(): RaycastThemeConfig {
  return useSyncExternalStore(
    raycastThemeStore.subscribe,
    raycastThemeStore.get,
    raycastThemeStore.get,
  );
}
