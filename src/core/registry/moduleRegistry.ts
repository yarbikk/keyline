import type { CastModule, ModuleId } from "../contracts/module";

type Listener = () => void;

const STORAGE_KEY = "cast:disabled-modules";

function loadDisabledIds(): Set<ModuleId> {
  if (typeof window === "undefined") {
    return new Set();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return new Set();
    }
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(
        parsed.filter((item): item is ModuleId => typeof item === "string"),
      );
    }
  } catch {
    // Ignore storage read errors
  }
  return new Set();
}

function saveDisabledIds(disabledIds: ReadonlySet<ModuleId>): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(Array.from(disabledIds)),
    );
  } catch {
    // Ignore storage write errors
  }
}

export interface ModuleRegistrySnapshot {
  readonly modules: readonly CastModule[];
  readonly disabledIds: ReadonlySet<ModuleId>;
}

export class ModuleRegistry {
  private modules = new Map<ModuleId, CastModule>();
  private disabledIds: Set<ModuleId> = loadDisabledIds();
  private snapshot: readonly CastModule[] = [];
  private stateSnapshot: ModuleRegistrySnapshot = Object.freeze({
    modules: this.snapshot,
    disabledIds: new Set(this.disabledIds),
  });
  private listeners = new Set<Listener>();

  register(module: CastModule): void {
    if (this.modules.has(module.id)) {
      throw new Error(`Module "${module.id}" is already registered`);
    }
    this.modules.set(module.id, module);
    void module.init?.();
    this.updateSnapshot();
  }

  unregister(id: ModuleId): boolean {
    const existing = this.modules.get(id);
    if (!existing) {
      return false;
    }
    void existing.destroy?.();
    this.modules.delete(id);
    this.updateSnapshot();
    return true;
  }

  get(id: ModuleId): CastModule | undefined {
    return this.modules.get(id);
  }

  getAll = (): readonly CastModule[] => {
    return this.snapshot;
  };

  getState = (): ModuleRegistrySnapshot => {
    return this.stateSnapshot;
  };

  isEnabled(id: ModuleId): boolean {
    return !this.disabledIds.has(id);
  }

  setEnabled(id: ModuleId, enabled: boolean): void {
    const currentlyEnabled = !this.disabledIds.has(id);
    if (currentlyEnabled === enabled) {
      return;
    }
    if (enabled) {
      this.disabledIds.delete(id);
    } else {
      this.disabledIds.add(id);
    }
    saveDisabledIds(this.disabledIds);
    this.updateSnapshot();
  }

  toggleEnabled(id: ModuleId): void {
    this.setEnabled(id, this.disabledIds.has(id));
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private updateSnapshot(): void {
    this.snapshot = Object.freeze(Array.from(this.modules.values()));
    this.stateSnapshot = Object.freeze({
      modules: this.snapshot,
      disabledIds: new Set(this.disabledIds),
    });
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const moduleRegistry = new ModuleRegistry();
