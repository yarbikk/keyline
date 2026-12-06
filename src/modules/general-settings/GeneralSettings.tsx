import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  FileJson,
  Keyboard,
  Monitor,
  RefreshCw,
  RotateCcw,
  Sliders,
  Upload,
} from "lucide-react";
import {
  DEFAULT_APP_CONFIG,
  getAppConfig,
  getUiInfo,
  openConfigFile,
  reloadAppConfig,
  reloadUi,
  saveAppConfig,
  type AppConfig,
  type CoreConfig,
  type MonitorMode,
  type UiServerInfo,
} from "../../core/ipc/coreApi";
import { keyboardEventToShortcut } from "../../core/utils/shortcut";

type SettingsTab = "hotkey" | "window" | "behavior" | "config";
type RecordingTarget = "hotkey" | "modules" | "actions" | null;

const GLOBAL_PRESETS = [
  "Alt+Space",
  "Ctrl+Space",
  "Alt+Q",
  "Ctrl+Shift+Space",
  "Off",
];

const MONITOR_MODES: { id: MonitorMode; label: string }[] = [
  { id: "cursor", label: "Follow Cursor" },
  { id: "primary", label: "Primary Monitor" },
];

const IN_APP_MOD_PRESETS = ["Ctrl+M", "Ctrl+Shift+M", "Alt+M"];
const IN_APP_ACT_PRESETS = ["Ctrl+K", "Ctrl+P", "Alt+K"];

export function GeneralSettings() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [tab, setTab] = useState<SettingsTab>("hotkey");
  const [recording, setRecording] = useState<RecordingTarget>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [uiInfo, setUiInfo] = useState<UiServerInfo | null>(null);

  useEffect(() => {
    void getAppConfig().then(setConfig);
    void getUiInfo().then(setUiInfo);
  }, []);

  const showTempStatus = (msg: string) => {
    setStatus(msg);
    setTimeout(() => setStatus(null), 2000);
  };

  const applyCorePatch = async (patch: Partial<CoreConfig>) => {
    setError(null);
    const prev = config;
    const next: AppConfig = {
      ...config,
      core: { ...config.core, ...patch },
    };
    setConfig(next);
    try {
      const saved = await saveAppConfig(next);
      setConfig(saved);
    } catch (err) {
      setConfig(prev);
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  useEffect(() => {
    if (!recording) {
      delete document.body.dataset.recordingShortcut;
      return;
    }

    document.body.dataset.recordingShortcut = "1";

    const onCaptureKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === "Escape") {
        setRecording(null);
        return;
      }

      const combo = keyboardEventToShortcut(e, true);
      if (!combo) {
        return;
      }

      const target = recording;
      setRecording(null);
      if (target === "hotkey") {
        void applyCorePatch({ hotkey: combo });
      } else if (target === "modules") {
        void applyCorePatch({ modulesShortcut: combo });
      } else if (target === "actions") {
        void applyCorePatch({ actionsShortcut: combo });
      }
    };

    window.addEventListener("keydown", onCaptureKeyDown, { capture: true });
    return () => {
      delete document.body.dataset.recordingShortcut;
      window.removeEventListener("keydown", onCaptureKeyDown, { capture: true });
    };
  });

  const handleReload = async () => {
    setError(null);
    try {
      const loaded = await reloadAppConfig();
      setConfig(loaded);
      showTempStatus("Reloaded from config.json");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Failed to copy to clipboard");
    }
  };

  const handleImportJson = async () => {
    setError(null);
    try {
      const parsed = JSON.parse(importText) as Partial<AppConfig>;
      const merged: AppConfig = {
        core: { ...DEFAULT_APP_CONFIG.core, ...(parsed.core ?? {}) },
        apps: { ...DEFAULT_APP_CONFIG.apps, ...(parsed.apps ?? {}) },
        steam: { ...DEFAULT_APP_CONFIG.steam, ...(parsed.steam ?? {}) },
      };
      const saved = await saveAppConfig(merged);
      setConfig(saved);
      setImportOpen(false);
      setImportText("");
      showTempStatus("Config imported and applied");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid config JSON");
    }
  };

  const handleResetDefaults = async () => {
    setError(null);
    try {
      const saved = await saveAppConfig(DEFAULT_APP_CONFIG);
      setConfig(saved);
      showTempStatus("Reset to default config");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: typeof Keyboard }[] = [
    { id: "hotkey", label: "Hotkey", icon: Keyboard },
    { id: "window", label: "Window", icon: Monitor },
    { id: "behavior", label: "Behavior", icon: Sliders },
    { id: "config", label: "Config", icon: FileJson },
  ];

  const renderToggle = (
    label: string,
    hint: string,
    checked: boolean,
    onChange: (next: boolean) => void,
  ) => (
    <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[12.5px] font-medium text-white/85">{label}</p>
        <p className="text-[11px] text-white/40 mt-0.5">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? "bg-emerald-500/80 border-emerald-400/50"
            : "bg-white/[0.08] border-white/[0.12]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? "translate-x-[18px]" : "translate-x-[3px]"
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.03] border border-white/[0.07]">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium transition-colors ${
                active
                  ? "bg-white/[0.1] text-white"
                  : "text-white/50 hover:text-white/80 hover:bg-white/[0.04]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-400/30 text-[12px] text-rose-200">
          {error}
        </div>
      )}

      {tab === "hotkey" && (
        <div className="space-y-2.5">
          <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[12.5px] font-medium text-white/85">
                  Global Keyline Hotkey
                </p>
                <p className="text-[11px] text-white/40">
                  Press any modifier + key combo while recording (Esc cancels)
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <kbd className="px-2.5 py-1 rounded-md bg-white/[0.07] border border-white/[0.11] font-mono text-[12px] text-white/90">
                  {config.core.hotkey || "Off"}
                </kbd>
                <button
                  type="button"
                  onClick={() =>
                    setRecording(recording === "hotkey" ? null : "hotkey")
                  }
                  className={`px-2.5 py-1 rounded-md border text-[11.5px] font-medium transition-colors ${
                    recording === "hotkey"
                      ? "bg-sky-500/25 border-sky-400/50 text-sky-200 animate-pulse"
                      : "bg-white/[0.06] hover:bg-white/[0.12] border-white/[0.09] text-white/80"
                  }`}
                >
                  {recording === "hotkey" ? "Press keys..." : "Record"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {GLOBAL_PRESETS.map((preset) => {
                const value = preset === "Off" ? "" : preset;
                const active =
                  (config.core.hotkey || "") === value ||
                  (preset === "Off" &&
                    (!config.core.hotkey ||
                      config.core.hotkey.toLowerCase() === "off" ||
                      config.core.hotkey.toLowerCase() === "none"));
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => void applyCorePatch({ hotkey: value })}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                      active
                        ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                        : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.07] text-white/60"
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === "window" && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1.5 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.07]">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-white/75">Window Width</span>
                <span className="font-mono text-white/55">
                  {config.core.windowWidth}px
                </span>
              </div>
              <input
                type="range"
                min={500}
                max={1100}
                step={10}
                value={config.core.windowWidth}
                onChange={(e) =>
                  void applyCorePatch({ windowWidth: Number(e.target.value) })
                }
                className="w-full h-1.5 accent-emerald-400 cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-1.5 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.07]">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-white/75">Window Height</span>
                <span className="font-mono text-white/55">
                  {config.core.windowHeight}px
                </span>
              </div>
              <input
                type="range"
                min={300}
                max={760}
                step={10}
                value={config.core.windowHeight}
                onChange={(e) =>
                  void applyCorePatch({ windowHeight: Number(e.target.value) })
                }
                className="w-full h-1.5 accent-emerald-400 cursor-pointer"
              />
            </div>

            <div className="col-span-2 flex flex-col gap-1.5 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.07]">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-white/75">
                  Vertical Position (Top Offset)
                </span>
                <span className="font-mono text-white/55">
                  {Math.round(config.core.topOffsetPercent)}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={45}
                step={1}
                value={config.core.topOffsetPercent}
                onChange={(e) =>
                  void applyCorePatch({
                    topOffsetPercent: Number(e.target.value),
                  })
                }
                className="w-full h-1.5 accent-emerald-400 cursor-pointer"
              />
            </div>
          </div>

          <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-2">
            <p className="text-[12px] font-medium text-white/80">
              Monitor Placement
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {MONITOR_MODES.map((mode) => {
                const active = config.core.monitorMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => void applyCorePatch({ monitorMode: mode.id })}
                    className={`px-3 py-1.5 rounded-md border text-[12px] font-medium transition-colors ${
                      active
                        ? "bg-emerald-500/20 border-emerald-400/45 text-emerald-200"
                        : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-white/65"
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>

          {renderToggle(
            "Always on Top",
            "Keep Keyline floating above regular application windows",
            config.core.alwaysOnTop,
            (next) => void applyCorePatch({ alwaysOnTop: next }),
          )}

          {renderToggle(
            "Hide on Focus Loss",
            "Automatically hide Keyline when clicking outside the launcher",
            config.core.hideOnBlur,
            (next) => void applyCorePatch({ hideOnBlur: next }),
          )}
        </div>
      )}

      {tab === "behavior" && (
        <div className="space-y-2.5">
          {renderToggle(
            "Launch at Windows Startup",
            "Register Keyline in HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run",
            config.core.autostart,
            (next) => void applyCorePatch({ autostart: next }),
          )}

          {renderToggle(
            "Reset Search on Open",
            "Clear query and return to Search view each time Keyline opens",
            config.core.resetOnOpen,
            (next) => void applyCorePatch({ resetOnOpen: next }),
          )}

          <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[12.5px] font-medium text-white/85">
                  Modules Menu Shortcut
                </p>
                <p className="text-[11px] text-white/40">
                  In-app shortcut to switch between Search and Modules
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <kbd className="px-2 py-0.5 rounded bg-white/[0.07] border border-white/[0.11] font-mono text-[11.5px] text-white/90">
                  {config.core.modulesShortcut}
                </kbd>
                <button
                  type="button"
                  onClick={() =>
                    setRecording(recording === "modules" ? null : "modules")
                  }
                  className={`px-2 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                    recording === "modules"
                      ? "bg-sky-500/25 border-sky-400/50 text-sky-200 animate-pulse"
                      : "bg-white/[0.06] hover:bg-white/[0.12] border-white/[0.09] text-white/80"
                  }`}
                >
                  {recording === "modules" ? "Press..." : "Record"}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {IN_APP_MOD_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => void applyCorePatch({ modulesShortcut: preset })}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                    config.core.modulesShortcut === preset
                      ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                      : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.07] text-white/60"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[12.5px] font-medium text-white/85">
                  Actions Popover Shortcut
                </p>
                <p className="text-[11px] text-white/40">
                  In-app shortcut to open secondary item actions
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <kbd className="px-2 py-0.5 rounded bg-white/[0.07] border border-white/[0.11] font-mono text-[11.5px] text-white/90">
                  {config.core.actionsShortcut}
                </kbd>
                <button
                  type="button"
                  onClick={() =>
                    setRecording(recording === "actions" ? null : "actions")
                  }
                  className={`px-2 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                    recording === "actions"
                      ? "bg-sky-500/25 border-sky-400/50 text-sky-200 animate-pulse"
                      : "bg-white/[0.06] hover:bg-white/[0.12] border-white/[0.09] text-white/80"
                  }`}
                >
                  {recording === "actions" ? "Press..." : "Record"}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {IN_APP_ACT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => void applyCorePatch({ actionsShortcut: preset })}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                    config.core.actionsShortcut === preset
                      ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                      : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.07] text-white/60"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "config" && (
        <div className="space-y-2.5">
          <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-[12.5px] font-medium text-white/85">
                  Frontend & Modules Source
                </p>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                    uiInfo?.mode === "disk"
                      ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
                      : "bg-white/[0.07] text-white/60"
                  }`}
                >
                  {uiInfo?.mode === "disk"
                    ? "Live Disk (auto-reload)"
                    : uiInfo?.mode === "dev"
                      ? "Dev HMR"
                      : "Embedded"}
                </span>
              </div>
              <p className="text-[11px] font-mono text-white/40 truncate mt-0.5">
                {uiInfo?.path || (uiInfo?.mode === "disk" ? "dist/" : "Bundled inside exe")}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void reloadUi()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-[11.5px] text-white/80 hover:text-white transition-colors shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload UI</span>
            </button>
          </div>

          <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-white/85">
                Runtime Config File
              </p>
              <p className="text-[11px] font-mono text-white/40 truncate">
                %APPDATA%\Cast\config.json
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void openConfigFile()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-[11.5px] text-white/80 hover:text-white transition-colors"
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>Open</span>
              </button>

              <button
                type="button"
                onClick={() => void handleReload()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-[11.5px] text-white/80 hover:text-white transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload</span>
              </button>
            </div>
          </div>

          <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-2">
            <p className="text-[12px] text-white/65">
              JSON Backup & Reset
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyJson()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-[11.5px] text-white/80 transition-colors"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? "Copied" : "Copy JSON"}</span>
              </button>

              <button
                type="button"
                onClick={() => setImportOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-[11.5px] text-white/80 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>

              <button
                type="button"
                onClick={() => void handleResetDefaults()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.06] hover:bg-rose-500/20 border border-white/[0.09] hover:border-rose-400/40 text-[11.5px] text-white/80 hover:text-rose-200 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {importOpen && (
            <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-2">
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={4}
                placeholder="Paste Keyline config.json here..."
                className="w-full px-2.5 py-2 rounded-md bg-black/30 border border-white/[0.1] text-[11.5px] font-mono text-white/85 placeholder:text-white/30 outline-none focus:border-emerald-400/40"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="px-2.5 py-1 rounded-md bg-white/[0.05] text-[11.5px] text-white/60 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleImportJson()}
                  className="px-2.5 py-1 rounded-md bg-emerald-500/25 border border-emerald-400/45 text-[11.5px] font-medium text-emerald-200 hover:bg-emerald-500/35"
                >
                  Apply JSON
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {status && (
        <p className="text-[11.5px] text-emerald-300/90 px-1">{status}</p>
      )}
    </div>
  );
}
