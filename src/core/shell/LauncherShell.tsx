import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { Gamepad2, Info, Settings2 } from "lucide-react";
import type { ModuleAction, ModuleResultItem } from "../contracts/module";
import {
  DEFAULT_APP_CONFIG,
  getAppConfig,
  hideLauncherWindow,
  isTauriRuntime,
  listBackendModules,
  type AppConfig,
  type BackendModuleMeta,
} from "../ipc/coreApi";
import { matchesShortcutEvent } from "../utils/shortcut";
import { moduleRegistry } from "../registry/moduleRegistry";
import {
  RaycastShell,
  buildRaycastSearchSections,
} from "../../modules/appearance/AppearanceShell";
import { useRaycastTheme } from "../../modules/appearance/themeStore";
import { AppIcon } from "../../modules/apps";
import {
  createSteamActions,
  getCachedSteamIcon,
} from "../../modules/steam";
import { ModulesView, buildModuleEntries } from "./ModulesView";
import { AboutPanel } from "./AboutPanel";
import { SearchInput, type LauncherView } from "./SearchInput";
import { SearchView, getSearchVisibleItems } from "./SearchView";
import { favoritesStore, useFavorites } from "./favoritesStore";
import { recentItemsStore, useRecentItems } from "./recentItemsStore";
import { useModuleSearch } from "./useModuleSearch";

const PINNABLE_MODULES = new Set(["apps", "steam", "general-settings"]);
const HISTORY_MODULES = new Set(["apps", "steam"]);
const NON_LAUNCH_ACTION_IDS = new Set([
  "toggle-favorite",
  "favorite-up",
  "favorite-down",
  "remove-recent",
  "clear-recent",
  "copy-id",
]);

interface StoredItemDescriptor {
  id: string;
  moduleId: string;
  title: string;
  subtitle?: string;
  accessory?: string;
}

function reconstructStoredItem(
  entry: StoredItemDescriptor,
  liveMap: Map<string, ModuleResultItem>,
): ModuleResultItem | null {
  const live = liveMap.get(entry.id);
  if (live) {
    return live;
  }

  if (entry.moduleId === "apps" && entry.id.startsWith("apps:")) {
    const appId = entry.id.slice("apps:".length);
    return {
      id: entry.id,
      moduleId: "apps",
      title: entry.title,
      subtitle: entry.subtitle,
      accessory: entry.accessory ?? "App",
      icon: (
        <AppIcon
          appId={appId}
          name={entry.title}
          subtitle={entry.subtitle ?? ""}
        />
      ),
      actions: [
        {
          id: "launch",
          title: "Open Application",
          shortcut: "↵",
          perform: async () => {
            await invoke("apps_launch", { id: appId });
            await hideLauncherWindow();
          },
        },
      ],
    };
  }

  if (entry.moduleId === "steam" && entry.id.startsWith("steam:")) {
    const appId = entry.id.slice("steam:".length);
    const cachedIcon = getCachedSteamIcon(appId);
    return {
      id: entry.id,
      moduleId: "steam",
      title: entry.title,
      subtitle: entry.subtitle,
      accessory: "Steam",
      icon: cachedIcon ? (
        <img
          src={cachedIcon}
          alt=""
          draggable={false}
          className="w-6 h-6 object-cover rounded-[4px]"
        />
      ) : (
        <Gamepad2
          className="w-4 h-4 text-indigo-300/85"
          strokeWidth={1.75}
        />
      ),
      actions: createSteamActions(appId),
    };
  }

  if (entry.moduleId === "general-settings") {
    return {
      id: entry.id,
      moduleId: "general-settings",
      title: entry.title,
      subtitle: entry.subtitle,
      accessory: "Settings",
      icon: (
        <Settings2 className="w-4 h-4 text-sky-300" strokeWidth={1.75} />
      ),
      actions: [
        {
          id: "open-settings",
          title: "Open General Settings",
          shortcut: "↵",
          perform: () => {
            window.dispatchEvent(
              new CustomEvent("cast:open-module-settings", {
                detail: { moduleId: "general-settings" },
              }),
            );
          },
        },
      ],
    };
  }

  return null;
}

function isPinnableItem(item: ModuleResultItem): boolean {
  return PINNABLE_MODULES.has(item.moduleId);
}

export function LauncherShell() {
  const { modules, disabledIds } = useSyncExternalStore(
    moduleRegistry.subscribe,
    moduleRegistry.getState,
    moduleRegistry.getState,
  );
  const [backendModules, setBackendModules] = useState<BackendModuleMeta[]>([]);
  const [appConfig, setAppConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const appConfigRef = useRef<AppConfig>(DEFAULT_APP_CONFIG);
  const [requestedSettingsId, setRequestedSettingsId] = useState<string | null>(
    null,
  );
  const [view, setView] = useState<LauncherView>("search");
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [actionIndex, setActionIndex] = useState(0);
  const [infoOpen, setInfoOpen] = useState(false);
  const [animateOpen, setAnimateOpen] = useState(true);
  const [pendingConfirm, setPendingConfirm] = useState<{
    item: ModuleResultItem;
    action: ModuleAction;
    message: string;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    appConfigRef.current = appConfig;
  }, [appConfig]);

  useEffect(() => {
    void listBackendModules().then(setBackendModules);
    void getAppConfig().then(setAppConfig);

    const onConfigUpdated = (e: Event) => {
      const detail = (e as CustomEvent<AppConfig>).detail;
      if (detail) {
        setAppConfig(detail);
      }
    };
    window.addEventListener("cast:config-updated", onConfigUpdated);
    return () =>
      window.removeEventListener("cast:config-updated", onConfigUpdated);
  }, []);

  const focusInput = useCallback(() => {
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, []);

  const switchView = useCallback(
    (nextView: LauncherView) => {
      setInfoOpen(false);
      setView(nextView);
      setQuery("");
      setSelectedIndex(0);
      focusInput();
    },
    [focusInput],
  );

  const openModules = useCallback(() => switchView("modules"), [switchView]);
  const toggleView = useCallback(
    () => switchView(view === "search" ? "modules" : "search"),
    [switchView, view],
  );
  const clearRequestedSettings = useCallback(
    () => setRequestedSettingsId(null),
    [],
  );

  useEffect(() => {
    const onOpenModuleSettings = (e: Event) => {
      const moduleId = (e as CustomEvent<{ moduleId?: string }>).detail
        ?.moduleId;
      if (!moduleId) {
        return;
      }
      setActionsOpen(false);
      setView("modules");
      setQuery("");
      setSelectedIndex(0);
      setRequestedSettingsId(moduleId);
    };
    window.addEventListener("cast:open-module-settings", onOpenModuleSettings);
    return () =>
      window.removeEventListener(
        "cast:open-module-settings",
        onOpenModuleSettings,
      );
  }, []);

  useEffect(() => {
    if (!isTauriRuntime()) {
      return;
    }

    let unlisten: (() => void) | undefined;
    let active = true;

    void listen("core:shown", () => {
      if (!active) return;
      setPendingConfirm(null);
      setAnimateOpen(false);
      requestAnimationFrame(() => {
        if (active) {
          setAnimateOpen(true);
        }
      });
      if (appConfigRef.current.core.resetOnOpen) {
        setInfoOpen(false);
        setView("search");
        setQuery("");
        setSelectedIndex(0);
        setActionsOpen(false);
        setActionIndex(0);
        setRequestedSettingsId(null);
      }
      focusInput();
    }).then((fn) => {
      if (active) {
        unlisten = fn;
      } else {
        fn();
      }
    });

    return () => {
      active = false;
      unlisten?.();
    };
  }, [focusInput]);

  const { items: rawSearchItems } = useModuleSearch(
    view === "search" ? query : "",
    modules,
    disabledIds,
  );

  const isRaycastLayout = useMemo(
    () =>
      modules.some(
        (mod) => mod.providesLayout === "raycast" && !disabledIds.has(mod.id),
      ),
    [modules, disabledIds],
  );

  const favorites = useFavorites();
  const recentOpened = useRecentItems();

  const toggleFavoriteItem = useCallback((item: ModuleResultItem) => {
    if (!isPinnableItem(item)) {
      return;
    }
    favoritesStore.toggle({
      id: item.id,
      moduleId: item.moduleId,
      title: item.title,
      subtitle: item.subtitle,
      accessory: item.accessory
        ?.replace(/^★\s*/, "")
        .replace(/^Recent\s*·\s*/, ""),
    });
  }, []);

  const withFavoriteAction = useCallback(
    (item: ModuleResultItem): ModuleResultItem => {
      if (!isPinnableItem(item)) {
        return item;
      }
      const pinned = favorites.some((fav) => fav.id === item.id);
      const hasPinAction = item.actions.some((a) => a.id === "toggle-favorite");
      if (hasPinAction) {
        return item;
      }
      const pinAction: ModuleAction = {
        id: "toggle-favorite",
        title: pinned ? "Unpin from Favorites" : "Pin to Favorites",
        shortcut: "Ctrl+P",
        perform: () => {
          toggleFavoriteItem(item);
        },
      };
      return {
        ...item,
        accessory: pinned ? `★ ${item.accessory ?? "Pinned"}` : item.accessory,
        actions: [...item.actions, pinAction],
      };
    },
    [favorites, toggleFavoriteItem],
  );

  const decoratedRawItems = useMemo(
    () => rawSearchItems.map(withFavoriteAction),
    [rawSearchItems, withFavoriteAction],
  );

  const liveItemMap = useMemo(() => {
    const map = new Map<string, ModuleResultItem>();
    for (const item of decoratedRawItems) {
      map.set(item.id, item);
    }
    return map;
  }, [decoratedRawItems]);

  const favoriteItems = useMemo<ModuleResultItem[]>(() => {
    if (query.trim().length > 0 || favorites.length === 0) {
      return [];
    }
    const items: ModuleResultItem[] = [];
    for (const fav of favorites) {
      if (disabledIds.has(fav.moduleId)) {
        continue;
      }
      const base = reconstructStoredItem(fav, liveItemMap);
      if (base) {
        items.push(withFavoriteAction(base));
      }
    }
    return items.map((item, idx) => {
      const reorderActions: ModuleAction[] = [];
      if (idx > 0) {
        reorderActions.push({
          id: "favorite-up",
          title: "Move Favorite Up",
          shortcut: "Alt+↑",
          perform: () => {
            if (favoritesStore.moveUp(item.id)) {
              setSelectedIndex((prev) => Math.max(0, prev - 1));
            }
          },
        });
      }
      if (idx < items.length - 1) {
        reorderActions.push({
          id: "favorite-down",
          title: "Move Favorite Down",
          shortcut: "Alt+↓",
          perform: () => {
            if (favoritesStore.moveDown(item.id)) {
              setSelectedIndex((prev) => prev + 1);
            }
          },
        });
      }
      return reorderActions.length > 0
        ? { ...item, actions: [...item.actions, ...reorderActions] }
        : item;
    });
  }, [disabledIds, favorites, liveItemMap, query, withFavoriteAction]);

  const favoriteIdSet = useMemo(
    () => new Set(favoriteItems.map((item) => item.id)),
    [favoriteItems],
  );

  const recentSuggestionItems = useMemo<ModuleResultItem[]>(() => {
    if (query.trim().length > 0 || recentOpened.length === 0) {
      return [];
    }
    const out: ModuleResultItem[] = [];
    for (const entry of recentOpened) {
      if (disabledIds.has(entry.moduleId) || favoriteIdSet.has(entry.id)) {
        continue;
      }
      const base = reconstructStoredItem(entry, liveItemMap);
      if (!base) {
        continue;
      }
      const withPin = withFavoriteAction(base);
      out.push({
        ...withPin,
        accessory: entry.accessory
          ? `Recent · ${entry.accessory}`
          : "Recent",
        actions: [
          ...withPin.actions,
          {
            id: "remove-recent",
            title: "Remove from Recent",
            perform: () => {
              recentItemsStore.remove(entry.id);
            },
          },
          {
            id: "clear-recent",
            title: "Clear Recent History",
            perform: () => {
              recentItemsStore.clear();
            },
          },
        ],
      });
    }
    return out;
  }, [
    disabledIds,
    favoriteIdSet,
    liveItemMap,
    query,
    recentOpened,
    withFavoriteAction,
  ]);

  const suggestedModuleItems = useMemo(() => {
    if (query.trim().length > 0) {
      return decoratedRawItems;
    }
    const recentIdSet = new Set(recentSuggestionItems.map((item) => item.id));
    return [
      ...recentSuggestionItems,
      ...decoratedRawItems.filter(
        (item) => !favoriteIdSet.has(item.id) && !recentIdSet.has(item.id),
      ),
    ];
  }, [decoratedRawItems, favoriteIdSet, query, recentSuggestionItems]);

  const searchSections = useMemo(
    () =>
      getSearchVisibleItems(
        query,
        suggestedModuleItems,
        openModules,
        favoriteItems,
      ),
    [query, suggestedModuleItems, openModules, favoriteItems],
  );

  const raycastTheme = useRaycastTheme();
  const raycastSections = useMemo(
    () =>
      buildRaycastSearchSections(
        query,
        suggestedModuleItems,
        openModules,
        raycastTheme.showWelcomeBanner,
        favoriteItems,
      ),
    [
      query,
      suggestedModuleItems,
      openModules,
      raycastTheme.showWelcomeBanner,
      favoriteItems,
    ],
  );

  const activeSearchItems = isRaycastLayout
    ? raycastSections.allItems
    : searchSections.allItems;

  const moduleEntries = useMemo(
    () => buildModuleEntries(modules, disabledIds, backendModules, query),
    [modules, disabledIds, backendModules, query],
  );

  const activeListLength =
    view === "search"
      ? activeSearchItems.length
      : moduleEntries.allEntries.length;

  const selectedSearchItem =
    view === "search" ? activeSearchItems[selectedIndex] : undefined;
  const hasMultipleActions = (selectedSearchItem?.actions.length ?? 0) > 1;

  useEffect(() => {
    if (isRaycastLayout) {
      return;
    }
    const onOpenInfo = () => {
      setActionsOpen(false);
      setInfoOpen(true);
    };
    window.addEventListener("keyline:open-info", onOpenInfo);
    return () => window.removeEventListener("keyline:open-info", onOpenInfo);
  }, [isRaycastLayout]);

  useEffect(() => {
    setSelectedIndex(0);
    setActionsOpen(false);
    setActionIndex(0);
    setPendingConfirm(null);
  }, [query, view]);

  useEffect(() => {
    setActionsOpen(false);
    setActionIndex(0);
    setPendingConfirm(null);
  }, [selectedIndex]);

  useEffect(() => {
    if (!pendingConfirm) {
      return;
    }
    const timer = window.setTimeout(() => {
      setPendingConfirm(null);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [pendingConfirm]);

  useEffect(() => {
    if (activeListLength === 0) {
      if (selectedIndex !== 0) setSelectedIndex(0);
      return;
    }
    if (selectedIndex >= activeListLength) {
      setSelectedIndex(activeListLength - 1);
    }
  }, [activeListLength, selectedIndex]);

  const runConfirmedAction = useCallback(
    (item: ModuleResultItem, action: ModuleAction) => {
      if (
        HISTORY_MODULES.has(item.moduleId) &&
        !NON_LAUNCH_ACTION_IDS.has(action.id)
      ) {
        const cleanAccessory = item.accessory
          ?.replace(/^★\s*/, "")
          .replace(/^Recent\s*·\s*/, "");
        recentItemsStore.record({
          id: item.id,
          moduleId: item.moduleId,
          title: item.title,
          subtitle: item.subtitle,
          accessory: cleanAccessory === "Recent" ? undefined : cleanAccessory,
        });
      }
      void action.perform();
    },
    [],
  );

  const executeAction = useCallback(
    (item: ModuleResultItem, action: ModuleAction | undefined) => {
      setActionsOpen(false);
      if (!action) {
        return;
      }
      if (action.confirmMessage) {
        const isArmed =
          pendingConfirm &&
          pendingConfirm.item.id === item.id &&
          pendingConfirm.action.id === action.id;
        if (!isArmed) {
          setPendingConfirm({
            item,
            action,
            message: action.confirmMessage,
          });
          return;
        }
      }
      setPendingConfirm(null);
      runConfirmedAction(item, action);
    },
    [pendingConfirm, runConfirmedAction],
  );

  const executeItem = useCallback(
    (item: ModuleResultItem) => {
      executeAction(item, item.actions[0]);
    },
    [executeAction],
  );

  const executePrimaryAction = useCallback(() => {
    if (view === "search") {
      if (selectedSearchItem) {
        executeItem(selectedSearchItem);
      }
      return;
    }
    const entry = moduleEntries.allEntries[selectedIndex];
    if (entry?.toggleable) {
      moduleRegistry.toggleEnabled(entry.id);
    }
  }, [executeItem, moduleEntries.allEntries, selectedIndex, selectedSearchItem, view]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (matchesShortcutEvent(e, appConfig.core.modulesShortcut)) {
        e.preventDefault();
        setActionsOpen(false);
        toggleView();
        return;
      }

      if (
        view === "search" &&
        selectedSearchItem &&
        matchesShortcutEvent(e, "Ctrl+P") &&
        isPinnableItem(selectedSearchItem)
      ) {
        e.preventDefault();
        toggleFavoriteItem(selectedSearchItem);
        return;
      }

      if (
        view === "search" &&
        matchesShortcutEvent(e, appConfig.core.actionsShortcut)
      ) {
        if (hasMultipleActions) {
          e.preventDefault();
          setActionsOpen((prev) => !prev);
          setActionIndex(0);
        }
        return;
      }

      if (actionsOpen && view === "search" && selectedSearchItem) {
        const actions = selectedSearchItem.actions;
        if (e.key === "Escape") {
          e.preventDefault();
          setActionsOpen(false);
          return;
        }
        if (e.key === "ArrowDown" && actions.length > 0) {
          e.preventDefault();
          setActionIndex((prev) => (prev + 1) % actions.length);
          return;
        }
        if (e.key === "ArrowUp" && actions.length > 0) {
          e.preventDefault();
          setActionIndex((prev) => (prev - 1 + actions.length) % actions.length);
          return;
        }
        if (e.key === "Enter" && actions.length > 0) {
          e.preventDefault();
          const chosen = actions[actionIndex];
          executeAction(selectedSearchItem, chosen);
          return;
        }
      }

      if (
        e.altKey &&
        !e.ctrlKey &&
        !e.shiftKey &&
        view === "search" &&
        query.trim().length === 0 &&
        selectedSearchItem &&
        favoriteIdSet.has(selectedSearchItem.id)
      ) {
        if (e.key === "ArrowUp") {
          e.preventDefault();
          if (favoritesStore.moveUp(selectedSearchItem.id)) {
            setSelectedIndex((prev) => Math.max(0, prev - 1));
          }
          return;
        }
        if (e.key === "ArrowDown") {
          e.preventDefault();
          if (favoritesStore.moveDown(selectedSearchItem.id)) {
            setSelectedIndex((prev) => prev + 1);
          }
          return;
        }
      }

      if (e.key === "Escape") {
        e.preventDefault();
        if (infoOpen) {
          setInfoOpen(false);
        } else if (pendingConfirm) {
          setPendingConfirm(null);
        } else if (query.length > 0) {
          setQuery("");
        } else if (view === "modules") {
          switchView("search");
        } else {
          void hideLauncherWindow();
        }
        return;
      }

      if (e.key === "ArrowDown" && activeListLength > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % activeListLength);
        return;
      }

      if (e.key === "ArrowUp" && activeListLength > 0) {
        e.preventDefault();
        setSelectedIndex(
          (prev) => (prev - 1 + activeListLength) % activeListLength,
        );
        return;
      }

      if (e.key === "Enter" && activeListLength > 0) {
        e.preventDefault();
        executePrimaryAction();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    actionIndex,
    actionsOpen,
    activeListLength,
    appConfig.core.actionsShortcut,
    appConfig.core.modulesShortcut,
    executeAction,
    executePrimaryAction,
    favoriteIdSet,
    hasMultipleActions,
    infoOpen,
    pendingConfirm,
    query.length,
    selectedSearchItem,
    switchView,
    toggleFavoriteItem,
    toggleView,
    view,
  ]);

  const totalModules = useMemo(() => {
    const ids = new Set<string>();
    for (const mod of modules) ids.add(mod.id);
    for (const mod of backendModules) ids.add(mod.id);
    return ids.size;
  }, [modules, backendModules]);

  if (isRaycastLayout) {
    return (
      <RaycastShell
        inputRef={inputRef}
        view={view}
        query={query}
        onQueryChange={setQuery}
        onToggleView={toggleView}
        onOpenModules={openModules}
        sections={raycastSections}
        moduleEntries={moduleEntries}
        selectedIndex={selectedIndex}
        onSelectIndex={setSelectedIndex}
        onExecuteItem={executeItem}
        onToggleModule={(id) => moduleRegistry.toggleEnabled(id)}
        selectedSearchItem={selectedSearchItem}
        hasMultipleActions={hasMultipleActions}
        actionsOpen={actionsOpen}
        actionIndex={actionIndex}
        onToggleActions={() => {
          setActionsOpen((prev) => !prev);
          setActionIndex(0);
        }}
        onCloseActions={() => setActionsOpen(false)}
        onSelectActionIndex={setActionIndex}
        onExecuteAction={(action) => {
          if (selectedSearchItem) {
            executeAction(selectedSearchItem, action);
          } else {
            setActionsOpen(false);
            void action.perform();
          }
        }}
        onPrimaryAction={executePrimaryAction}
        requestedSettingsId={requestedSettingsId}
        onSettingsIdConsumed={clearRequestedSettings}
        modulesShortcut={appConfig.core.modulesShortcut}
        actionsShortcut={appConfig.core.actionsShortcut}
        globalHotkey={appConfig.core.hotkey}
        animateIn={animateOpen}
        pendingConfirm={
          pendingConfirm
            ? {
                message: pendingConfirm.message,
                onConfirm: () => {
                  const current = pendingConfirm;
                  setPendingConfirm(null);
                  runConfirmedAction(current.item, current.action);
                },
                onCancel: () => setPendingConfirm(null),
              }
            : null
        }
      />
    );
  }

  return (
    <div
      className={`relative w-screen h-screen flex flex-col rounded-xl bg-[#141417]/80 border border-white/[0.11] shadow-2xl overflow-hidden ${
        animateOpen ? "keyline-animate-in" : ""
      }`}
    >
      <SearchInput
        ref={inputRef}
        value={query}
        onChange={(val) => {
          setInfoOpen(false);
          setQuery(val);
        }}
        view={view}
        onToggleView={toggleView}
        moduleCount={totalModules}
        placeholder={
          infoOpen
            ? "Keyline Info (Esc to close)"
            : view === "modules"
              ? "Filter modules..."
              : "Search Keyline..."
        }
      />

      {infoOpen ? (
        <AboutPanel
          totalModules={moduleEntries.totalExternalCount}
          enabledModules={moduleEntries.enabledExternalCount}
        />
      ) : view === "search" ? (
        <SearchView
          query={query}
          sections={searchSections}
          selectedIndex={selectedIndex}
          onSelectIndex={setSelectedIndex}
          onExecuteItem={executeItem}
          onOpenModules={openModules}
          totalModules={totalModules}
        />
      ) : (
        <ModulesView
          query={query}
          entries={moduleEntries}
          selectedIndex={selectedIndex}
          onSelectIndex={setSelectedIndex}
          onToggleModule={(id) => moduleRegistry.toggleEnabled(id)}
          requestedSettingsId={requestedSettingsId}
          onSettingsIdConsumed={clearRequestedSettings}
        />
      )}

      {actionsOpen && view === "search" && selectedSearchItem && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setActionsOpen(false)}
          />
          <div className="absolute bottom-11 right-3 w-56 rounded-xl bg-[#1b1b20]/95 backdrop-blur-xl border border-white/[0.12] shadow-2xl p-1.5 z-20">
            <div className="px-2.5 py-1 text-[11px] font-medium text-white/40 truncate border-b border-white/[0.06] mb-1">
              {selectedSearchItem.title}
            </div>
            <div className="space-y-0.5">
              {selectedSearchItem.actions.map((action, idx) => {
                const isActive = idx === actionIndex;
                return (
                  <button
                    key={action.id}
                    type="button"
                    onMouseEnter={() => setActionIndex(idx)}
                    onClick={() =>
                      executeAction(selectedSearchItem, action)
                    }
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[12px] text-left transition-colors ${
                      isActive
                        ? "bg-white/[0.11] text-white"
                        : "text-white/75 hover:bg-white/[0.06]"
                    }`}
                  >
                    <span className="truncate">{action.title}</span>
                    {action.shortcut && (
                      <kbd className="px-1.5 py-0.5 rounded bg-white/[0.08] text-white/55 font-mono text-[10px] shrink-0">
                        {action.shortcut}
                      </kbd>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {pendingConfirm && (
        <div className="mx-3 mb-2 px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/35 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[12px] font-medium text-amber-200 truncate">
            {pendingConfirm.message} — Press Enter again to confirm
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPendingConfirm(null)}
              className="px-2 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.15] text-[11px] text-white/75"
            >
              Esc
            </button>
            <button
              type="button"
              onClick={() => {
                const current = pendingConfirm;
                setPendingConfirm(null);
                runConfirmedAction(current.item, current.action);
              }}
              className="px-2 py-0.5 rounded bg-rose-500/35 hover:bg-rose-500/50 border border-rose-400/40 text-[11px] font-medium text-rose-100"
            >
              Confirm ↵
            </button>
          </div>
        </div>
      )}

      <footer className="h-9 px-4 border-t border-white/[0.08] bg-black/20 flex items-center justify-between text-[11px] text-white/40 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setInfoOpen(false);
              toggleView();
            }}
            className="flex items-center gap-1.5 hover:text-white/75 transition-colors"
          >
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400/75" />
            Keyline Core · {totalModules}{" "}
            {totalModules === 1 ? "module" : "modules"}
          </button>

          <button
            type="button"
            onClick={() => {
              setActionsOpen(false);
              setInfoOpen((prev) => !prev);
            }}
            title="Keyline Info"
            aria-label="Keyline info"
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors ${
              infoOpen
                ? "bg-white/[0.11] text-white/90"
                : "hover:text-white/75 hover:bg-white/[0.06]"
            }`}
          >
            <Info className="w-3 h-3" strokeWidth={1.75} />
            <span>Info</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {view === "search" && hasMultipleActions && (
            <button
              type="button"
              onClick={() => {
                setActionsOpen((prev) => !prev);
                setActionIndex(0);
              }}
              className="flex items-center gap-1 hover:text-white/80 transition-colors"
            >
              <span>Actions</span>
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white/60 font-mono text-[10px]">
                {appConfig.core.actionsShortcut}
              </kbd>
            </button>
          )}
          <span className="flex items-center gap-1">
            Navigate
            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white/60 font-mono text-[10px]">
              ↑↓
            </kbd>
          </span>
          <span className="flex items-center gap-1">
            {view === "modules" ? "Toggle" : "Open"}
            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white/60 font-mono text-[10px]">
              ↵
            </kbd>
          </span>
          <span className="flex items-center gap-1">
            {view === "modules" ? "Search" : "Modules"}
            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white/60 font-mono text-[10px]">
              {appConfig.core.modulesShortcut}
            </kbd>
          </span>
          <span className="flex items-center gap-1">
            {view === "modules" && query.length === 0 ? "Back" : "Close"}
            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-white/60 font-mono text-[10px]">
              Esc
            </kbd>
          </span>
        </div>
      </footer>
    </div>
  );
}
