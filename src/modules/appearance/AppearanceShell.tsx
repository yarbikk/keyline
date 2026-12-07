import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import {
  ArrowLeft,
  Boxes,
  Compass,
  CornerDownLeft,
  Info,
  Palette,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { KeylineLogo } from "../../core/shell/KeylineLogo";
import type {
  ModuleAction,
  ModuleId,
  ModuleResultItem,
} from "../../core/contracts/module";
import {
  ModulesView,
  type ModuleEntriesResult,
} from "../../core/shell/ModulesView";
import type { LauncherView } from "../../core/shell/SearchInput";
import { AboutPanel, matchesInfoQuery } from "../../core/shell/AboutPanel";
import { WelcomeGuide } from "../../core/shell/WelcomeGuide";
import { getQueryVariants } from "../../core/utils/keyboardLayout";
import { formatShortcutParts } from "../../core/utils/shortcut";
import { ThemeCustomizer } from "./ThemeCustomizer";
import { hexToRgba, useRaycastTheme } from "./themeStore";

export interface RaycastSearchSections {
  bannerItem: ModuleResultItem | null;
  favoriteItems: ModuleResultItem[];
  suggestionItems: ModuleResultItem[];
  commandItems: ModuleResultItem[];
  allItems: ModuleResultItem[];
}

const COMMAND_KEYWORDS = [
  "modules",
  "extensions",
  "plugins",
  "settings",
  "layout",
  "модули",
];

const GUIDE_KEYWORDS = [
  "guide",
  "help",
  "welcome",
  "tutorial",
  "shortcuts",
  "гайд",
  "путеводитель",
  "справка",
  "помощь",
];

export function buildRaycastSearchSections(
  query: string,
  moduleItems: ModuleResultItem[],
  onOpenModules: () => void,
  showWelcomeBanner = true,
  favoriteItems: ModuleResultItem[] = [],
): RaycastSearchSections {
  const trimmed = query.trim().toLowerCase();

  const openGuideAction = () => {
    window.dispatchEvent(new CustomEvent("keyline:open-guide"));
  };

  const openInfoAction = () => {
    window.dispatchEvent(new CustomEvent("keyline:open-info"));
  };

  const infoCommandItem: ModuleResultItem = {
    id: "core:info",
    moduleId: "core",
    title: "Keyline Info",
    subtitle: "Version, runtime mode, modules & repository",
    accessory: "Info",
    icon: <Info className="w-[18px] h-[18px]" strokeWidth={1.75} />,
    actions: [
      {
        id: "open-info",
        title: "Open Info",
        shortcut: "↵",
        perform: openInfoAction,
      },
    ],
  };

  const modulesCommandItem: ModuleResultItem = {
    id: "core:modules",
    moduleId: "core",
    title: "Modules",
    subtitle: "Keyline",
    accessory: "Command",
    icon: (
      <SlidersHorizontal
        className="w-[18px] h-[18px]"
        strokeWidth={1.75}
      />
    ),
    actions: [
      {
        id: "open",
        title: "Open Modules",
        shortcut: "↵",
        perform: onOpenModules,
      },
    ],
  };

  const guideCommandItem: ModuleResultItem = {
    id: "raycast:welcome",
    moduleId: "core",
    title: "New to Keyline",
    subtitle: "Interactive guide: shortcuts, modules & search examples",
    accessory: "Guide",
    icon: <Compass className="w-[20px] h-[20px]" strokeWidth={1.75} />,
    actions: [
      {
        id: "open-guide",
        title: "Open Guide",
        shortcut: "↵",
        perform: openGuideAction,
      },
      {
        id: "open-modules",
        title: "Open Modules",
        perform: onOpenModules,
      },
    ],
  };

  if (trimmed.length === 0) {
    const bannerItem: ModuleResultItem | null = showWelcomeBanner
      ? guideCommandItem
      : null;

    const suggestionItems = moduleItems;
    const commandItems = [modulesCommandItem];
    return {
      bannerItem,
      favoriteItems,
      suggestionItems,
      commandItems,
      allItems: [
        ...(bannerItem ? [bannerItem] : []),
        ...favoriteItems,
        ...suggestionItems,
        ...commandItems,
      ],
    };
  }

  const variants = getQueryVariants(query);
  const showModulesCmd = variants.some((v) =>
    COMMAND_KEYWORDS.some((kw) => kw.includes(v)),
  );
  const showGuideCmd = variants.some((v) =>
    GUIDE_KEYWORDS.some((kw) => kw.includes(v) || v.includes(kw)),
  );
  const showInfoCmd = matchesInfoQuery(query);
  const suggestionItems = moduleItems;
  const commandItems = [
    ...(showInfoCmd ? [infoCommandItem] : []),
    ...(showGuideCmd ? [guideCommandItem] : []),
    ...(showModulesCmd ? [modulesCommandItem] : []),
  ];

  return {
    bannerItem: null,
    favoriteItems: [],
    suggestionItems,
    commandItems,
    allItems: [...suggestionItems, ...commandItems],
  };
}

function resolveRowTypeLabel(item: ModuleResultItem): string {
  if (item.moduleId === "steam") {
    return "Game";
  }
  if (
    item.accessory === "Start Menu" ||
    item.accessory === "Desktop" ||
    item.accessory === "App" ||
    item.accessory === "Store"
  ) {
    return "Application";
  }
  return item.accessory ?? "Command";
}

interface RaycastShellProps {
  inputRef: RefObject<HTMLInputElement | null>;
  view: LauncherView;
  query: string;
  onQueryChange: (value: string) => void;
  onToggleView: () => void;
  onOpenModules: () => void;
  sections: RaycastSearchSections;
  moduleEntries: ModuleEntriesResult;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onExecuteItem: (item: ModuleResultItem) => void;
  onToggleModule: (id: ModuleId) => void;
  selectedSearchItem: ModuleResultItem | undefined;
  hasMultipleActions: boolean;
  actionsOpen: boolean;
  actionIndex: number;
  onToggleActions: () => void;
  onCloseActions: () => void;
  onSelectActionIndex: (index: number) => void;
  onExecuteAction: (action: ModuleAction) => void;
  onPrimaryAction: () => void;
  requestedSettingsId?: string | null;
  onSettingsIdConsumed?: () => void;
  modulesShortcut?: string;
  actionsShortcut?: string;
  globalHotkey?: string;
  animateIn?: boolean;
  pendingConfirm?: {
    message: string;
    onConfirm: () => void;
    onCancel: () => void;
  } | null;
}

export function RaycastShell({
  inputRef,
  view,
  query,
  onQueryChange,
  onToggleView,
  onOpenModules,
  sections,
  moduleEntries,
  selectedIndex,
  onSelectIndex,
  onExecuteItem,
  onToggleModule,
  selectedSearchItem,
  hasMultipleActions,
  actionsOpen,
  actionIndex,
  onToggleActions,
  onCloseActions,
  onSelectActionIndex,
  onExecuteAction,
  onPrimaryAction,
  requestedSettingsId,
  onSettingsIdConsumed,
  modulesShortcut = "Ctrl+M",
  actionsShortcut = "Ctrl+K",
  globalHotkey = "Alt+Space",
  animateIn = false,
  pendingConfirm = null,
}: RaycastShellProps) {
  const theme = useRaycastTheme();
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { bannerItem, favoriteItems, suggestionItems, commandItems, allItems } =
    sections;
  const trimmed = query.trim();

  useEffect(() => {
    if (view === "modules") {
      setCustomizeOpen(false);
      setGuideOpen(false);
      setInfoOpen(false);
    }
  }, [view]);

  useEffect(() => {
    const onOpenCustomizer = () => {
      setGuideOpen(false);
      setInfoOpen(false);
      setCustomizeOpen(true);
    };
    const onOpenGuide = () => {
      setCustomizeOpen(false);
      setInfoOpen(false);
      setGuideOpen(true);
    };
    const onOpenInfo = () => {
      setCustomizeOpen(false);
      setGuideOpen(false);
      setInfoOpen(true);
    };
    window.addEventListener("cast:open-raycast-customizer", onOpenCustomizer);
    window.addEventListener("keyline:open-guide", onOpenGuide);
    window.addEventListener("keyline:open-info", onOpenInfo);
    return () => {
      window.removeEventListener(
        "cast:open-raycast-customizer",
        onOpenCustomizer,
      );
      window.removeEventListener("keyline:open-guide", onOpenGuide);
      window.removeEventListener("keyline:open-info", onOpenInfo);
    };
  }, []);

  useEffect(() => {
    const onCaptureKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === ",") {
        e.preventDefault();
        e.stopPropagation();
        setGuideOpen(false);
        setInfoOpen(false);
        setCustomizeOpen((prev) => !prev);
        return;
      }

      if (e.key === "Escape") {
        if (infoOpen) {
          e.preventDefault();
          e.stopPropagation();
          setInfoOpen(false);
          return;
        }
        if (guideOpen) {
          e.preventDefault();
          e.stopPropagation();
          setGuideOpen(false);
          return;
        }
        if (customizeOpen) {
          e.preventDefault();
          e.stopPropagation();
          setCustomizeOpen(false);
          return;
        }
      }

      if (
        (guideOpen || infoOpen) &&
        (e.key === "ArrowUp" || e.key === "ArrowDown")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener("keydown", onCaptureKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", onCaptureKeyDown, { capture: true });
  }, [customizeOpen, guideOpen, infoOpen]);

  useEffect(() => {
    if (view === "search" && !customizeOpen && !guideOpen && !infoOpen) {
      rowRefs.current[selectedIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [selectedIndex, allItems.length, view, customizeOpen, guideOpen, infoOpen]);

  let flatIndex = 0;
  const dividerColorRgba = hexToRgba(theme.dividerColor, theme.dividerOpacity);
  const selectedRowBgRgba = hexToRgba(
    theme.rowSelectedBg,
    theme.rowSelectedOpacity,
  );
  const selectedRowBorderRgba = hexToRgba(
    theme.rowSelectedBorderColor,
    theme.rowSelectedBorderOpacity,
  );

  const keycapStyle: CSSProperties = {
    backgroundColor: theme.kbdBg,
    borderStyle: "solid",
    borderWidth: `${theme.kbdBorderWidth}px`,
    borderColor: theme.kbdBorderColor,
    borderRadius: `${theme.kbdRadius}px`,
    color: theme.textPrimary,
  };

  const renderCommandRow = (item: ModuleResultItem) => {
    const idx = flatIndex++;
    const isSelected = idx === selectedIndex;

    return (
      <button
        key={item.id}
        ref={(el) => {
          rowRefs.current[idx] = el;
        }}
        type="button"
        onMouseEnter={() => onSelectIndex(idx)}
        onClick={() => onExecuteItem(item)}
        style={{
          height: `${theme.rowHeight}px`,
          borderRadius: `${theme.rowRadius}px`,
          backgroundColor: isSelected ? selectedRowBgRgba : undefined,
          borderStyle: "solid",
          borderWidth: `${theme.rowSelectedBorderWidth}px`,
          borderColor: isSelected ? selectedRowBorderRgba : "transparent",
        }}
        className={`w-full flex items-center justify-between px-[12px] shrink-0 text-left transition-colors ${
          isSelected ? "" : "hover:bg-white/[0.05]"
        }`}
      >
        <div className="flex items-center gap-[12px] min-w-0 flex-1">
          {theme.showIcons && (
            <div
              style={{
                width: `${theme.iconSize}px`,
                height: `${theme.iconSize}px`,
                borderRadius: `${theme.iconRadius}px`,
                color: theme.textSecondary,
              }}
              className="flex items-center justify-center shrink-0 overflow-hidden [&>img]:size-full [&>svg]:w-[82%] [&>svg]:h-[82%]"
            >
              {item.icon ?? <Boxes strokeWidth={1.75} />}
            </div>
          )}
          <div className="flex items-center gap-[8px] min-w-0 flex-1">
            <span
              className="font-semibold truncate"
              style={{
                color: theme.textPrimary,
                fontSize: `${theme.titleFontSize}px`,
              }}
            >
              {item.title}
            </span>
            {theme.showSubtitles && item.subtitle && (
              <span
                className="font-normal truncate"
                style={{
                  color: theme.textSecondary,
                  fontSize: `${theme.subtitleFontSize}px`,
                }}
              >
                {item.subtitle}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-[10px] shrink-0 pl-3">
          {item.moduleId === "steam" && (
            <span
              className="px-[8px] py-[2px] text-[11.5px] font-semibold leading-none"
              style={{
                backgroundColor: theme.badgeBg,
                color: theme.badgeText,
                borderRadius: `${theme.badgeRadius}px`,
              }}
            >
              Steam
            </span>
          )}
          {theme.showAccessories && (
            <span
              className="font-normal whitespace-nowrap"
              style={{
                color: theme.accessoryColor,
                fontSize: `${theme.subtitleFontSize}px`,
              }}
            >
              {resolveRowTypeLabel(item)}
            </span>
          )}
        </div>
      </button>
    );
  };

  const primaryActionLabel =
    customizeOpen || guideOpen || infoOpen
      ? "Done"
      : view === "modules"
        ? "Toggle"
        : selectedSearchItem?.actions[0]?.title ?? "Open";

  return (
    <div
      style={
        {
          backgroundColor: hexToRgba(theme.windowBg, theme.windowOpacity),
          borderRadius: `${theme.windowRadius}px`,
          borderStyle: "solid",
          borderWidth: `${theme.windowBorderWidth}px`,
          borderColor: hexToRgba(
            theme.windowBorderColor,
            theme.windowBorderOpacity,
          ),
          "--raycast-muted": theme.textMuted,
        } as CSSProperties
      }
      className={`relative w-screen h-screen flex flex-col shadow-[0px_4px_14px_0px_rgba(0,0,0,0.3),0px_24px_56px_0px_rgba(0,0,0,0.55)] overflow-hidden ${
        animateIn ? "keyline-animate-in" : ""
      }`}
    >
      <header
        style={{ height: `${theme.headerHeight}px` }}
        className="px-[16px] flex items-center justify-between gap-3 shrink-0"
      >
        <div className="flex items-center gap-[12px] flex-1 min-w-0">
          {customizeOpen || guideOpen || infoOpen ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setCustomizeOpen(false);
                  setGuideOpen(false);
                  setInfoOpen(false);
                }}
                aria-label="Back"
                style={{ color: theme.textSecondary }}
                className="p-1 -ml-1 rounded-[6px] hover:bg-white/[0.07] transition-colors shrink-0"
              >
                <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={2} />
              </button>
              <span
                className="font-semibold truncate"
                style={{
                  color: theme.textPrimary,
                  fontSize: `${Math.max(14, theme.searchFontSize - 2)}px`,
                }}
              >
                {infoOpen
                  ? "Keyline Info"
                  : guideOpen
                    ? "Keyline Guide"
                    : "Customize Appearance"}
              </span>
            </>
          ) : (
            <>
              {view === "modules" ? (
                <button
                  type="button"
                  onClick={onToggleView}
                  aria-label="Back to search"
                  style={{ color: theme.textSecondary }}
                  className="p-1 -ml-1 rounded-[6px] hover:bg-white/[0.07] transition-colors shrink-0"
                >
                  <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={2} />
                </button>
              ) : (
                <KeylineLogo className="w-[20px] h-[20px] shrink-0" />
              )}

              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder={
                  view === "modules"
                    ? "Filter modules..."
                    : "Search for apps or commands..."
                }
                autoFocus
                spellCheck={false}
                autoComplete="off"
                style={{
                  color: theme.textPrimary,
                  fontSize: `${theme.searchFontSize}px`,
                }}
                className="flex-1 min-w-0 bg-transparent font-normal placeholder:text-[var(--raycast-muted)] outline-none selection:bg-white/20"
              />
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!customizeOpen && !guideOpen && !infoOpen && query.length > 0 && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Clear search"
              style={{ color: theme.textMuted }}
              className="p-1 rounded-[6px] hover:bg-white/[0.07] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {customizeOpen || guideOpen || infoOpen ? (
            <button
              type="button"
              onClick={() => {
                setCustomizeOpen(false);
                setGuideOpen(false);
                setInfoOpen(false);
              }}
              style={keycapStyle}
              className="px-2.5 py-1 text-[12px] font-medium hover:opacity-90 transition-opacity"
            >
              Done
            </button>
          ) : (
            !theme.showFooter && (
              <button
                type="button"
                onClick={() => setCustomizeOpen(true)}
                title="Customize Appearance (Ctrl+,)"
                style={{ color: theme.textSecondary }}
                className="p-1.5 rounded-[6px] hover:bg-white/[0.07] transition-colors"
              >
                <Palette className="w-4 h-4" />
              </button>
            )
          )}
        </div>
      </header>

      {theme.dividerWidth > 0 && (
        <div
          style={{
            height: `${theme.dividerWidth}px`,
            backgroundColor: dividerColorRgba,
          }}
          className="w-full shrink-0"
        />
      )}

      {customizeOpen ? (
        <ThemeCustomizer />
      ) : infoOpen ? (
        <AboutPanel
          totalModules={moduleEntries.totalExternalCount}
          enabledModules={moduleEntries.enabledExternalCount}
          onOpenGuide={() => {
            setInfoOpen(false);
            setGuideOpen(true);
          }}
        />
      ) : guideOpen ? (
        <WelcomeGuide
          globalHotkey={globalHotkey}
          modulesShortcut={modulesShortcut}
          actionsShortcut={actionsShortcut}
          onTryQuery={(q) => {
            setGuideOpen(false);
            onQueryChange(q);
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
          onOpenModules={() => {
            setGuideOpen(false);
            onOpenModules();
          }}
          onOpenAppearance={() => {
            setGuideOpen(false);
            setCustomizeOpen(true);
          }}
        />
      ) : view === "search" ? (
        trimmed.length > 0 && allItems.length === 0 ? (
          <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
            <div
              style={{
                borderColor: dividerColorRgba,
                color: theme.textMuted,
              }}
              className="w-10 h-10 rounded-[10px] bg-white/[0.05] border flex items-center justify-center mb-3"
            >
              <SearchX className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <p
              className="font-semibold"
              style={{
                color: theme.textPrimary,
                fontSize: `${theme.titleFontSize}px`,
              }}
            >
              No results for &ldquo;{trimmed}&rdquo;
            </p>
            <p
              className="mt-1"
              style={{
                color: theme.textMuted,
                fontSize: `${theme.subtitleFontSize}px`,
              }}
            >
              Try another query or inspect installed modules
            </p>
            <button
              type="button"
              onClick={onOpenModules}
              style={keycapStyle}
              className="mt-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium hover:opacity-90 transition-opacity"
            >
              Open Modules
            </button>
          </main>
        ) : (
          <main
            style={{
              paddingLeft: `${theme.bodyPaddingX}px`,
              paddingRight: `${theme.bodyPaddingX}px`,
              gap: `${theme.rowGap}px`,
            }}
            className="flex-1 overflow-y-auto cast-scroll pt-[10px] pb-[8px] flex flex-col"
          >
            {bannerItem &&
              (() => {
                const bannerIdx = flatIndex++;
                const isSelected = bannerIdx === selectedIndex;
                return (
                  <>
                    <div
                      style={{
                        color: theme.sectionHeaderColor,
                        fontSize: `${theme.sectionFontSize}px`,
                      }}
                      className="px-[10px] pt-[4px] pb-[6px] font-semibold shrink-0"
                    >
                      Welcome to Keyline
                    </div>
                    <button
                      key={bannerItem.id}
                      ref={(el) => {
                        rowRefs.current[bannerIdx] = el;
                      }}
                      type="button"
                      onMouseEnter={() => onSelectIndex(bannerIdx)}
                      onClick={() => onExecuteItem(bannerItem)}
                      style={{
                        borderRadius: `${theme.rowRadius}px`,
                        backgroundColor: isSelected
                          ? selectedRowBgRgba
                          : "rgba(255,255,255,0.04)",
                        borderStyle: "solid",
                        borderWidth: `${theme.rowSelectedBorderWidth}px`,
                        borderColor: isSelected
                          ? selectedRowBorderRgba
                          : "transparent",
                      }}
                      className="w-full flex items-center justify-between px-[12px] py-[10px] shrink-0 text-left transition-colors hover:bg-white/[0.07]"
                    >
                      <div className="flex items-center gap-[12px] min-w-0">
                        {theme.showIcons && (
                          <div
                            style={{
                              borderRadius: `${theme.iconRadius}px`,
                              color: theme.textPrimary,
                            }}
                            className="size-[24px] bg-white/[0.08] flex items-center justify-center shrink-0"
                          >
                            {bannerItem.icon}
                          </div>
                        )}
                        <div className="flex flex-col gap-[2px] min-w-0">
                          <span
                            className="font-semibold leading-tight truncate"
                            style={{
                              color: theme.textPrimary,
                              fontSize: `${theme.titleFontSize}px`,
                            }}
                          >
                            {bannerItem.title}
                          </span>
                          {theme.showSubtitles && bannerItem.subtitle && (
                            <span
                              className="font-normal leading-tight truncate"
                              style={{
                                color: theme.textSecondary,
                                fontSize: `${theme.subtitleFontSize}px`,
                              }}
                            >
                              {bannerItem.subtitle}
                            </span>
                          )}
                        </div>
                      </div>
                      {theme.showAccessories && (
                        <span
                          className="font-medium shrink-0 pl-3"
                          style={{
                            color: theme.accessoryColor,
                            fontSize: `${theme.subtitleFontSize}px`,
                          }}
                        >
                          {bannerItem.accessory}
                        </span>
                      )}
                    </button>
                  </>
                );
              })()}

            {favoriteItems.length > 0 && (
              <>
                <div
                  style={{
                    color: theme.sectionHeaderColor,
                    fontSize: `${theme.sectionFontSize}px`,
                  }}
                  className="px-[10px] pt-[10px] pb-[4px] font-semibold shrink-0"
                >
                  Favorites
                </div>
                {favoriteItems.map(renderCommandRow)}
              </>
            )}

            {suggestionItems.length > 0 && (
              <>
                <div
                  style={{
                    color: theme.sectionHeaderColor,
                    fontSize: `${theme.sectionFontSize}px`,
                  }}
                  className="px-[10px] pt-[10px] pb-[4px] font-semibold shrink-0"
                >
                  {trimmed.length > 0 ? "Results" : "Suggestions"}
                </div>
                {suggestionItems.map(renderCommandRow)}
              </>
            )}

            {commandItems.length > 0 && (
              <>
                <div
                  style={{
                    color: theme.sectionHeaderColor,
                    fontSize: `${theme.sectionFontSize}px`,
                  }}
                  className="px-[10px] pt-[10px] pb-[4px] font-semibold shrink-0"
                >
                  Commands
                </div>
                {commandItems.map(renderCommandRow)}
              </>
            )}
          </main>
        )
      ) : (
        <ModulesView
          query={query}
          entries={moduleEntries}
          selectedIndex={selectedIndex}
          onSelectIndex={onSelectIndex}
          onToggleModule={onToggleModule}
          requestedSettingsId={requestedSettingsId}
          onSettingsIdConsumed={onSettingsIdConsumed}
        />
      )}

      {!customizeOpen &&
        !guideOpen &&
        !infoOpen &&
        actionsOpen &&
        view === "search" &&
        selectedSearchItem && (
          <>
            <div className="fixed inset-0 z-10" onClick={onCloseActions} />
            <div
              style={{
                bottom: `${(theme.showFooter ? theme.footerHeight : 0) + 8}px`,
                backgroundColor: hexToRgba(theme.footerBg, 0.98),
                borderColor: dividerColorRgba,
                borderRadius: `${Math.max(6, theme.rowRadius + 2)}px`,
              }}
              className="absolute right-[12px] w-56 border shadow-2xl p-1.5 z-20"
            >
              <div
                style={{
                  color: theme.textMuted,
                  borderColor: dividerColorRgba,
                }}
                className="px-2.5 py-1 text-[11px] font-medium truncate border-b mb-1"
              >
                {selectedSearchItem.title}
              </div>
              <div className="space-y-0.5">
                {selectedSearchItem.actions.map((action, idx) => {
                  const isActive = idx === actionIndex;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onMouseEnter={() => onSelectActionIndex(idx)}
                      onClick={() => onExecuteAction(action)}
                      style={{
                        borderRadius: `${Math.max(4, theme.rowRadius - 1)}px`,
                        backgroundColor: isActive
                          ? selectedRowBgRgba
                          : undefined,
                        color: isActive
                          ? theme.textPrimary
                          : theme.textSecondary,
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-[12.5px] text-left transition-colors hover:bg-white/[0.06]"
                    >
                      <span className="truncate">{action.title}</span>
                      {action.shortcut && (
                        <kbd
                          style={keycapStyle}
                          className="px-1.5 py-0.5 font-mono text-[10px] shrink-0"
                        >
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
              onClick={pendingConfirm.onCancel}
              className="px-2 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.15] text-[11px] text-white/75"
            >
              Esc
            </button>
            <button
              type="button"
              onClick={pendingConfirm.onConfirm}
              className="px-2 py-0.5 rounded bg-rose-500/35 hover:bg-rose-500/50 border border-rose-400/40 text-[11px] font-medium text-rose-100"
            >
              Confirm ↵
            </button>
          </div>
        </div>
      )}

      {theme.showFooter && (
        <>
          {theme.dividerWidth > 0 && (
            <div
              style={{
                height: `${theme.dividerWidth}px`,
                backgroundColor: dividerColorRgba,
              }}
              className="w-full shrink-0"
            />
          )}

          <footer
            style={{
              height: `${theme.footerHeight}px`,
              backgroundColor: hexToRgba(theme.footerBg, theme.footerOpacity),
            }}
            className="px-[14px] flex items-center justify-between shrink-0"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCustomizeOpen(false);
                  setGuideOpen(false);
                  setInfoOpen(false);
                  onToggleView();
                }}
                title={`Modules (${modulesShortcut})`}
                aria-label="Toggle modules menu"
                style={{
                  backgroundColor:
                    !customizeOpen && !guideOpen && !infoOpen && view === "modules"
                      ? selectedRowBgRgba
                      : undefined,
                  color:
                    !customizeOpen && !guideOpen && !infoOpen && view === "modules"
                      ? theme.textPrimary
                      : theme.textSecondary,
                }}
                className="w-[26px] h-[26px] -ml-[5px] rounded-[6px] flex flex-col items-start justify-center gap-[3.5px] px-[5px] hover:bg-white/[0.06] transition-colors"
              >
                <span className="block w-[13px] h-[1.5px] rounded-full bg-current" />
                <span className="block w-[9px] h-[1.5px] rounded-full bg-current" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setGuideOpen(false);
                  setInfoOpen(false);
                  setCustomizeOpen((prev) => !prev);
                }}
                title="Customize Appearance (Ctrl+,)"
                aria-label="Customize appearance"
                style={{
                  backgroundColor: customizeOpen
                    ? selectedRowBgRgba
                    : undefined,
                  color: customizeOpen
                    ? theme.textPrimary
                    : theme.textSecondary,
                }}
                className="w-[26px] h-[26px] rounded-[6px] flex items-center justify-center hover:bg-white/[0.06] transition-colors"
              >
                <Palette className="w-[14px] h-[14px]" strokeWidth={1.75} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setCustomizeOpen(false);
                  setGuideOpen(false);
                  onCloseActions();
                  setInfoOpen((prev) => !prev);
                }}
                title="Keyline Info"
                aria-label="Keyline info"
                style={{
                  backgroundColor: infoOpen
                    ? selectedRowBgRgba
                    : undefined,
                  color: infoOpen
                    ? theme.textPrimary
                    : theme.textSecondary,
                }}
                className="w-[26px] h-[26px] rounded-[6px] flex items-center justify-center hover:bg-white/[0.06] transition-colors"
              >
                <Info className="w-[14px] h-[14px]" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex items-center gap-[12px]">
              <button
                type="button"
                onClick={() => {
                  if (customizeOpen || guideOpen || infoOpen) {
                    setCustomizeOpen(false);
                    setGuideOpen(false);
                    setInfoOpen(false);
                  } else {
                    onPrimaryAction();
                  }
                }}
                style={{ color: theme.textPrimary }}
                className="flex items-center gap-[8px] text-[13px] font-semibold hover:opacity-90 transition-opacity"
              >
                <span>{primaryActionLabel}</span>
                <span
                  style={keycapStyle}
                  className="h-[22px] w-[24px] flex items-center justify-center"
                >
                  <CornerDownLeft className="w-[12px] h-[12px]" strokeWidth={2} />
                </span>
              </button>

              {!customizeOpen &&
                !guideOpen &&
                !infoOpen &&
                view === "search" &&
                hasMultipleActions && (
                <>
                  <span
                    style={{ backgroundColor: dividerColorRgba }}
                    className="w-px h-[14px]"
                  />
                  <button
                    type="button"
                    onClick={onToggleActions}
                    style={{ color: theme.textSecondary }}
                    className="flex items-center gap-[6px] text-[13px] font-medium hover:opacity-90 transition-opacity"
                  >
                    <span>Actions</span>
                    <span className="flex items-center gap-[3px]">
                      {formatShortcutParts(actionsShortcut).map((part) => (
                        <kbd
                          key={part}
                          style={keycapStyle}
                          className="h-[22px] px-[6px] text-[11px] font-medium flex items-center justify-center"
                        >
                          {part}
                        </kbd>
                      ))}
                    </span>
                  </button>
                </>
              )}
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
