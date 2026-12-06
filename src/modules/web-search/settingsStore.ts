import { useSyncExternalStore } from "react";

export type SearchEngineId = "google" | "duckduckgo" | "yandex" | "bing";

export interface QuicklinkItem {
  id: string;
  title: string;
  url: string;
  keyword: string;
}

export interface WebSearchSettings {
  enableDirectUrls: boolean;
  enablePrefixes: boolean;
  enableFallbackSearch: boolean;
  defaultEngine: SearchEngineId;
  quicklinks: QuicklinkItem[];
}

export const DEFAULT_QUICKLINKS: QuicklinkItem[] = [
  {
    id: "ql-github",
    title: "GitHub",
    url: "https://github.com",
    keyword: "gh github гитхаб",
  },
  {
    id: "ql-youtube",
    title: "YouTube",
    url: "https://www.youtube.com",
    keyword: "yt youtube ютуб",
  },
  {
    id: "ql-chatgpt",
    title: "ChatGPT",
    url: "https://chatgpt.com",
    keyword: "gpt chatgpt чатгпт",
  },
];

export const DEFAULT_WEB_SEARCH_SETTINGS: WebSearchSettings = {
  enableDirectUrls: true,
  enablePrefixes: true,
  enableFallbackSearch: true,
  defaultEngine: "google",
  quicklinks: DEFAULT_QUICKLINKS,
};

const STORAGE_KEY = "keyline:web-search-settings";

function loadSettings(): WebSearchSettings {
  if (typeof window === "undefined") {
    return { ...DEFAULT_WEB_SEARCH_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_WEB_SEARCH_SETTINGS };
    }
    const parsed = JSON.parse(raw) as Partial<WebSearchSettings>;
    const engine: SearchEngineId =
      parsed.defaultEngine === "google" ||
      parsed.defaultEngine === "duckduckgo" ||
      parsed.defaultEngine === "yandex" ||
      parsed.defaultEngine === "bing"
        ? parsed.defaultEngine
        : "google";

    const quicklinks = Array.isArray(parsed.quicklinks)
      ? parsed.quicklinks.filter(
          (q): q is QuicklinkItem =>
            Boolean(q) &&
            typeof q === "object" &&
            typeof q.id === "string" &&
            typeof q.title === "string" &&
            typeof q.url === "string" &&
            typeof q.keyword === "string",
        )
      : DEFAULT_QUICKLINKS;

    return {
      enableDirectUrls:
        typeof parsed.enableDirectUrls === "boolean"
          ? parsed.enableDirectUrls
          : DEFAULT_WEB_SEARCH_SETTINGS.enableDirectUrls,
      enablePrefixes:
        typeof parsed.enablePrefixes === "boolean"
          ? parsed.enablePrefixes
          : DEFAULT_WEB_SEARCH_SETTINGS.enablePrefixes,
      enableFallbackSearch:
        typeof parsed.enableFallbackSearch === "boolean"
          ? parsed.enableFallbackSearch
          : DEFAULT_WEB_SEARCH_SETTINGS.enableFallbackSearch,
      defaultEngine: engine,
      quicklinks,
    };
  } catch {
    return { ...DEFAULT_WEB_SEARCH_SETTINGS };
  }
}

function saveSettings(settings: WebSearchSettings): void {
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

class WebSearchSettingsStore {
  private current: WebSearchSettings = loadSettings();
  private listeners = new Set<Listener>();

  get = (): WebSearchSettings => this.current;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  update(patch: Partial<WebSearchSettings>): void {
    this.current = { ...this.current, ...patch };
    saveSettings(this.current);
    for (const listener of this.listeners) {
      listener();
    }
  }

  addQuicklink(title: string, url: string, keyword: string): void {
    const cleanTitle = title.trim();
    let cleanUrl = url.trim();
    if (!cleanTitle || !cleanUrl) return;
    if (!/^https?:\/\//i.test(cleanUrl)) {
      cleanUrl = `https://${cleanUrl}`;
    }
    const next: QuicklinkItem = {
      id: `ql-${Date.now()}`,
      title: cleanTitle,
      url: cleanUrl,
      keyword: keyword.trim() || cleanTitle.toLowerCase(),
    };
    this.update({ quicklinks: [...this.current.quicklinks, next] });
  }

  removeQuicklink(id: string): void {
    this.update({
      quicklinks: this.current.quicklinks.filter((q) => q.id !== id),
    });
  }
}

export const webSearchSettingsStore = new WebSearchSettingsStore();

export function useWebSearchSettings(): WebSearchSettings {
  return useSyncExternalStore(
    webSearchSettingsStore.subscribe,
    webSearchSettingsStore.get,
    webSearchSettingsStore.get,
  );
}
