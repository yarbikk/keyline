import { useSyncExternalStore } from "react";

export interface RecentItemEntry {
  id: string;
  moduleId: string;
  title: string;
  subtitle?: string;
  accessory?: string;
  openedAt: number;
}

const STORAGE_KEY = "cast:recent-items";
const MAX_RECENT = 8;

function loadRecentItems(): RecentItemEntry[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter(
        (item): item is RecentItemEntry =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as RecentItemEntry).id === "string" &&
          typeof (item as RecentItemEntry).moduleId === "string" &&
          typeof (item as RecentItemEntry).title === "string",
      )
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

function saveRecentItems(entries: readonly RecentItemEntry[]): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage write errors
  }
}

type Listener = () => void;

class RecentItemsStore {
  private current: RecentItemEntry[] = loadRecentItems();
  private listeners = new Set<Listener>();

  get = (): readonly RecentItemEntry[] => this.current;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  record(entry: Omit<RecentItemEntry, "openedAt">): void {
    const filtered = this.current.filter((item) => item.id !== entry.id);
    const next: RecentItemEntry = {
      ...entry,
      openedAt: Date.now(),
    };
    this.current = [next, ...filtered].slice(0, MAX_RECENT);
    saveRecentItems(this.current);
    this.notify();
  }

  remove(id: string): void {
    const next = this.current.filter((item) => item.id !== id);
    if (next.length === this.current.length) {
      return;
    }
    this.current = next;
    saveRecentItems(this.current);
    this.notify();
  }

  clear(): void {
    if (this.current.length === 0) {
      return;
    }
    this.current = [];
    saveRecentItems(this.current);
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const recentItemsStore = new RecentItemsStore();

export function useRecentItems(): readonly RecentItemEntry[] {
  return useSyncExternalStore(
    recentItemsStore.subscribe,
    recentItemsStore.get,
    recentItemsStore.get,
  );
}
