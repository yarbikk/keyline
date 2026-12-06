import { useSyncExternalStore } from "react";

export interface FavoriteEntry {
  id: string;
  moduleId: string;
  title: string;
  subtitle?: string;
  accessory?: string;
  query?: string;
  pinnedAt: number;
}

const STORAGE_KEY = "cast:favorites";

function loadFavorites(): FavoriteEntry[] {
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
    return parsed.filter(
      (item): item is FavoriteEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as FavoriteEntry).id === "string" &&
        typeof (item as FavoriteEntry).moduleId === "string" &&
        typeof (item as FavoriteEntry).title === "string",
    );
  } catch {
    return [];
  }
}

function saveFavorites(entries: readonly FavoriteEntry[]): void {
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

class FavoritesStore {
  private current: FavoriteEntry[] = loadFavorites();
  private listeners = new Set<Listener>();

  get = (): readonly FavoriteEntry[] => this.current;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  isFavorite(id: string): boolean {
    return this.current.some((item) => item.id === id);
  }

  toggle(entry: Omit<FavoriteEntry, "pinnedAt">): boolean {
    if (this.isFavorite(entry.id)) {
      this.remove(entry.id);
      return false;
    }
    const next: FavoriteEntry = {
      ...entry,
      pinnedAt: Date.now(),
    };
    this.current = [next, ...this.current];
    saveFavorites(this.current);
    this.notify();
    return true;
  }

  remove(id: string): void {
    const next = this.current.filter((item) => item.id !== id);
    if (next.length === this.current.length) {
      return;
    }
    this.current = next;
    saveFavorites(this.current);
    this.notify();
  }

  moveUp(id: string): boolean {
    const idx = this.current.findIndex((item) => item.id === id);
    if (idx <= 0) {
      return false;
    }
    const next = [...this.current];
    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
    this.current = next;
    saveFavorites(this.current);
    this.notify();
    return true;
  }

  moveDown(id: string): boolean {
    const idx = this.current.findIndex((item) => item.id === id);
    if (idx < 0 || idx >= this.current.length - 1) {
      return false;
    }
    const next = [...this.current];
    [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
    this.current = next;
    saveFavorites(this.current);
    this.notify();
    return true;
  }

  clear(): void {
    if (this.current.length === 0) {
      return;
    }
    this.current = [];
    saveFavorites(this.current);
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const favoritesStore = new FavoritesStore();

export function useFavorites(): readonly FavoriteEntry[] {
  return useSyncExternalStore(
    favoritesStore.subscribe,
    favoritesStore.get,
    favoritesStore.get,
  );
}
