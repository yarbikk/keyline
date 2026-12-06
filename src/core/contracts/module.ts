import type { ReactNode } from "react";

export type ModuleId = string;

export interface ModuleAction {
  id: string;
  title: string;
  shortcut?: string;
  confirmMessage?: string;
  perform: () => void | Promise<void>;
}

export interface ModuleResultItem {
  id: string;
  moduleId: ModuleId;
  title: string;
  subtitle?: string;
  accessory?: string;
  icon?: ReactNode;
  score?: number;
  actions: ModuleAction[];
}

export interface ModuleQueryContext {
  query: string;
  signal: AbortSignal;
}

export interface CastModule {
  readonly id: ModuleId;
  readonly name: string;
  readonly version: string;
  readonly description?: string;
  readonly icon?: ReactNode;
  readonly providesLayout?: string;
  renderSettings?: () => ReactNode;
  init?: () => void | Promise<void>;
  destroy?: () => void | Promise<void>;
  search?: (
    ctx: ModuleQueryContext,
  ) => ModuleResultItem[] | Promise<ModuleResultItem[]>;
}
