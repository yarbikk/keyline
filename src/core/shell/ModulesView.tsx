import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Boxes, Cpu, SearchX, Settings } from "lucide-react";
import type { CastModule, ModuleId } from "../contracts/module";
import type { BackendModuleMeta } from "../ipc/coreApi";
import { matchesAnyVariant } from "../utils/keyboardLayout";
import { GeneralSettings } from "../../modules/general-settings/GeneralSettings";

export interface ModuleListEntry {
  id: string;
  name: string;
  version: string;
  description: string;
  kind: "core" | "frontend" | "backend" | "hybrid";
  enabled: boolean;
  toggleable: boolean;
  icon?: ReactNode;
  renderSettings?: () => ReactNode;
}

export interface ModuleEntriesResult {
  moduleEntries: ModuleListEntry[];
  systemEntries: ModuleListEntry[];
  allEntries: ModuleListEntry[];
  totalExternalCount: number;
  enabledExternalCount: number;
}

function matchesQuery(entry: ModuleListEntry, query: string): boolean {
  if (!query.trim()) {
    return true;
  }
  const haystack = `${entry.name} ${entry.id} ${entry.description} ${entry.kind}`;
  return matchesAnyVariant(haystack, query);
}

export function buildModuleEntries(
  frontendModules: readonly CastModule[],
  disabledIds: ReadonlySet<ModuleId>,
  backendModules: readonly BackendModuleMeta[],
  query: string,
): ModuleEntriesResult {
  const mergedMap = new Map<string, ModuleListEntry>();

  for (const mod of frontendModules) {
    mergedMap.set(mod.id, {
      id: mod.id,
      name: mod.name,
      version: mod.version,
      description: mod.description ?? "Frontend extension module",
      kind: "frontend",
      enabled: !disabledIds.has(mod.id),
      toggleable: true,
      icon: mod.icon,
      renderSettings: mod.renderSettings,
    });
  }

  for (const mod of backendModules) {
    const existing = mergedMap.get(mod.id);
    if (existing) {
      mergedMap.set(mod.id, {
        ...existing,
        kind: "hybrid",
      });
    } else {
      mergedMap.set(mod.id, {
        id: mod.id,
        name: mod.name,
        version: mod.version,
        description: "Native Rust backend module",
        kind: "backend",
        enabled: !disabledIds.has(mod.id),
        toggleable: true,
      });
    }
  }

  const rawModuleEntries = Array.from(mergedMap.values());
  const totalExternalCount = rawModuleEntries.length;
  const enabledExternalCount = rawModuleEntries.filter((e) => e.enabled).length;

  const rawSystemEntries: ModuleListEntry[] = [
    {
      id: "cast.core",
      name: "Keyline Core",
      version: "0.1.0",
      description: "Launcher window size, position & runtime config",
      kind: "core",
      enabled: true,
      toggleable: false,
      icon: <Cpu className="w-4 h-4 text-white/75" strokeWidth={1.75} />,
      renderSettings: () => <GeneralSettings />,
    },
  ];

  const moduleEntries = rawModuleEntries.filter((entry) =>
    matchesQuery(entry, query),
  );
  const systemEntries = rawSystemEntries.filter((entry) =>
    matchesQuery(entry, query),
  );

  return {
    moduleEntries,
    systemEntries,
    allEntries: [...moduleEntries, ...systemEntries],
    totalExternalCount,
    enabledExternalCount,
  };
}

interface ModulesViewProps {
  query: string;
  entries: ModuleEntriesResult;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onToggleModule: (id: ModuleId) => void;
  requestedSettingsId?: string | null;
  onSettingsIdConsumed?: () => void;
}

const KIND_LABELS: Record<ModuleListEntry["kind"], string> = {
  core: "Core",
  frontend: "Frontend",
  backend: "Backend",
  hybrid: "System",
};

export function ModulesView({
  query,
  entries,
  selectedIndex,
  onSelectIndex,
  onToggleModule,
  requestedSettingsId,
  onSettingsIdConsumed,
}: ModulesViewProps) {
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [activeSettingsId, setActiveSettingsId] = useState<string | null>(null);
  const {
    moduleEntries,
    systemEntries,
    allEntries,
    totalExternalCount,
    enabledExternalCount,
  } = entries;
  const trimmed = query.trim();

  useEffect(() => {
    if (!requestedSettingsId) {
      return;
    }
    const found = allEntries.find(
      (e) => e.id === requestedSettingsId && e.renderSettings,
    );
    if (found) {
      setActiveSettingsId(found.id);
    }
    onSettingsIdConsumed?.();
  }, [allEntries, onSettingsIdConsumed, requestedSettingsId]);

  const activeSettingsEntry = activeSettingsId
    ? allEntries.find((e) => e.id === activeSettingsId && e.renderSettings)
    : undefined;

  useEffect(() => {
    if (!activeSettingsEntry) {
      return;
    }

    const onCaptureKeyDown = (e: KeyboardEvent) => {
      if (document.body.dataset.recordingShortcut === "1") {
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setActiveSettingsId(null);
      }
    };

    window.addEventListener("keydown", onCaptureKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", onCaptureKeyDown, { capture: true });
  }, [activeSettingsEntry]);

  useEffect(() => {
    if (!activeSettingsEntry) {
      rowRefs.current[selectedIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [selectedIndex, allEntries.length, activeSettingsEntry]);

  if (activeSettingsEntry && activeSettingsEntry.renderSettings) {
    return (
      <main className="flex-1 flex flex-col min-h-0">
        <div className="px-3 py-2 border-b border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveSettingsId(null)}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[12px] font-medium text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Modules</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[12.5px] font-semibold text-white/90 truncate">
              {activeSettingsEntry.name}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-white/50">
              v{activeSettingsEntry.version}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto cast-scroll p-3">
          {activeSettingsEntry.renderSettings()}
        </div>
      </main>
    );
  }

  if (trimmed.length > 0 && allEntries.length === 0) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center mb-3">
          <SearchX className="w-4 h-4 text-white/40" strokeWidth={1.75} />
        </div>
        <p className="text-[13px] font-medium text-white/75">
          No modules matching &ldquo;{trimmed}&rdquo;
        </p>
        <p className="mt-1 text-[12px] text-white/35">
          Clear the filter to see all available modules
        </p>
      </main>
    );
  }

  let flatIndex = 0;

  const renderEntryRow = (entry: ModuleListEntry) => {
    const idx = flatIndex++;
    const isSelected = idx === selectedIndex;

    return (
      <div
        key={`${entry.kind}:${entry.id}`}
        ref={(el) => {
          rowRefs.current[idx] = el;
        }}
        onMouseEnter={() => onSelectIndex(idx)}
        onClick={() => {
          onSelectIndex(idx);
          if (entry.toggleable) {
            onToggleModule(entry.id);
          } else if (entry.renderSettings) {
            setActiveSettingsId(entry.id);
          }
        }}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
          entry.toggleable || entry.renderSettings
            ? "cursor-pointer"
            : "cursor-default"
        } ${isSelected ? "bg-white/[0.09]" : "hover:bg-white/[0.05]"} ${
          entry.enabled ? "" : "opacity-60"
        }`}
      >
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
            isSelected
              ? "bg-white/[0.1] border-white/[0.14]"
              : "bg-white/[0.05] border-white/[0.07]"
          }`}
        >
          {entry.icon ?? (
            <Boxes className="w-4 h-4 text-white/55" strokeWidth={1.75} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[13.5px] font-medium text-white/90 truncate">
              {entry.name}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-white/50 shrink-0">
              v{entry.version}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07] text-[10px] text-white/45 shrink-0">
              {KIND_LABELS[entry.kind]}
            </span>
          </div>
          <p className="text-[12px] text-white/45 truncate mt-0.5">
            {entry.description}
          </p>
        </div>

        <div className="shrink-0 pl-2 flex items-center gap-2">
          {entry.renderSettings && (
            <button
              type="button"
              title={`Configure ${entry.name}`}
              aria-label={`Configure ${entry.name}`}
              onClick={(e) => {
                e.stopPropagation();
                setActiveSettingsId(entry.id);
              }}
              className="p-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.13] border border-white/[0.08] text-white/60 hover:text-white transition-colors"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          )}

          {entry.toggleable ? (
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-medium ${
                  entry.enabled ? "text-emerald-300/90" : "text-white/35"
                }`}
              >
                {entry.enabled ? "On" : "Off"}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={entry.enabled}
                aria-label={`Toggle ${entry.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleModule(entry.id);
                }}
                className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors ${
                  entry.enabled
                    ? "bg-emerald-500/80 border-emerald-400/50"
                    : "bg-white/[0.08] border-white/[0.12]"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                    entry.enabled ? "translate-x-[18px]" : "translate-x-[3px]"
                  }`}
                />
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-400/20 text-[11px] font-medium text-emerald-300/90">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Active
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <main className="flex-1 overflow-y-auto cast-scroll px-2.5 py-2 space-y-3">
      {(moduleEntries.length > 0 || trimmed.length === 0) && (
        <section>
          <div className="px-2.5 py-1 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-white/35">
            <span>Modules</span>
            <span>
              {enabledExternalCount} / {totalExternalCount} enabled
            </span>
          </div>

          {moduleEntries.length > 0 ? (
            <div className="space-y-0.5">{moduleEntries.map(renderEntryRow)}</div>
          ) : (
            <div className="mx-1 px-3.5 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center shrink-0">
                <Boxes className="w-4 h-4 text-white/40" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-white/75">
                  No external modules connected yet
                </p>
                <p className="text-[11.5px] font-mono text-white/35 truncate mt-0.5">
                  src/modules/ · src-tauri/src/modules/
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {systemEntries.length > 0 && (
        <section>
          <div className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-white/35">
            System
          </div>
          <div className="space-y-0.5">{systemEntries.map(renderEntryRow)}</div>
        </section>
      )}
    </main>
  );
}
