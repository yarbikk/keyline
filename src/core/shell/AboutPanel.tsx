import { useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  FileJson,
  Info,
} from "lucide-react";
import pkg from "../../../package.json";
import {
  DEFAULT_APP_CONFIG,
  getAppConfig,
  getUiInfo,
  openConfigFile,
  openExternalUrl,
  type AppConfig,
  type UiServerInfo,
} from "../ipc/coreApi";
import { getQueryVariants } from "../utils/keyboardLayout";
import { KeylineLogo } from "./KeylineLogo";
import { useFavorites } from "./favoritesStore";
import { useRecentItems } from "./recentItemsStore";

export const INFO_KEYWORDS = [
  "info",
  "about",
  "version",
  "инфо",
  "информация",
  "версия",
  "о программе",
];

export function matchesInfoQuery(query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return false;
  }
  return getQueryVariants(trimmed).some((v) =>
    INFO_KEYWORDS.some((kw) => kw.includes(v) || v.includes(kw)),
  );
}

interface AboutPanelProps {
  totalModules: number;
  enabledModules: number;
  onOpenGuide?: () => void;
}

export function AboutPanel({
  totalModules,
  enabledModules,
  onOpenGuide,
}: AboutPanelProps) {
  const [uiInfo, setUiInfo] = useState<UiServerInfo | null>(null);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [copied, setCopied] = useState(false);
  const favorites = useFavorites();
  const recent = useRecentItems();

  useEffect(() => {
    void getUiInfo().then(setUiInfo);
    void getAppConfig().then(setConfig);
  }, []);

  const versionLabel = `v${pkg.version}-alpha`;
  const uiModeLabel =
    uiInfo?.mode === "disk"
      ? "Live Disk (auto-reload)"
      : uiInfo?.mode === "dev"
        ? "Dev HMR"
        : "Embedded";

  const rows = [
    {
      label: "Version",
      value: `${versionLabel} · Alpha Build`,
    },
    {
      label: "Stack",
      value: "Tauri v2 · Rust · React 19 · TypeScript",
    },
    {
      label: "UI Source",
      value: uiModeLabel,
    },
    {
      label: "Modules",
      value: `${enabledModules} / ${totalModules} active`,
    },
    {
      label: "Shortcuts & Size",
      value: `${config.core.hotkey || "Off"} · ${config.core.windowWidth}×${config.core.windowHeight}px`,
    },
    {
      label: "Pinned / Recent",
      value: `${favorites.length} favorites · ${recent.length} recent`,
    },
    {
      label: "Config File",
      value: "%APPDATA%\\Cast\\config.json",
    },
  ];

  const handleCopyInfo = async () => {
    const summary = [
      `Keyline ${versionLabel}`,
      `Stack: Tauri v2 / Rust / React 19 / TypeScript`,
      `UI Mode: ${uiModeLabel}${uiInfo?.path ? ` (${uiInfo.path})` : ""}`,
      `Modules: ${enabledModules}/${totalModules} enabled`,
      `Hotkey: ${config.core.hotkey || "Off"}`,
      `Window: ${config.core.windowWidth}x${config.core.windowHeight}`,
      `Repo: https://github.com/yarbikk/keyline`,
    ].join("\n");

    try {
      await navigator.clipboard?.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <main className="flex-1 overflow-y-auto cast-scroll px-3.5 py-3 space-y-3">
      {/* Header card */}
      <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <KeylineLogo className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-[14.5px] font-semibold text-white/95 truncate">
                Keyline
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-[10.5px] font-mono font-semibold text-sky-300">
                {versionLabel}
              </span>
            </div>
            <p className="text-[11.5px] text-white/50 truncate mt-0.5">
              Modular command launcher for Windows
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyInfo()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-[11.5px] text-white/80 hover:text-white transition-colors shrink-0"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-300" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span>{copied ? "Copied" : "Copy Info"}</span>
        </button>
      </div>

      {/* Runtime details */}
      <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] divide-y divide-white/[0.06]">
        {rows.map((row) => (
          <div
            key={row.label}
            className="px-3 py-1.5 flex items-center justify-between gap-3"
          >
            <span className="text-[11.5px] text-white/50 shrink-0">
              {row.label}
            </span>
            <span className="text-[12px] font-mono text-white/85 truncate text-right">
              {row.value}
            </span>
          </div>
        ))}
        {uiInfo?.path && (
          <div className="px-3 py-1.5 flex items-center justify-between gap-3">
            <span className="text-[11.5px] text-white/50 shrink-0">
              UI Path
            </span>
            <span className="text-[11px] font-mono text-white/60 truncate text-right">
              {uiInfo.path}
            </span>
          </div>
        )}
      </div>

      {/* Links & quick actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              void openExternalUrl("https://github.com/yarbikk/keyline")
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] text-[11.5px] text-white/80 hover:text-white transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>GitHub</span>
          </button>
          <button
            type="button"
            onClick={() =>
              void openExternalUrl("https://github.com/yarbikk/keyline/releases")
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] text-[11.5px] text-white/80 hover:text-white transition-colors"
          >
            <Info className="w-3.5 h-3.5" />
            <span>Releases</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void openConfigFile()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] text-[11.5px] text-white/80 hover:text-white transition-colors"
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>Config</span>
          </button>
          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] text-[11.5px] text-white/80 hover:text-white transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Guide</span>
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
