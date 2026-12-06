import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { FolderPlus, RefreshCw, Trash2 } from "lucide-react";
import {
  DEFAULT_APP_CONFIG,
  getAppConfig,
  isTauriRuntime,
  saveAppConfig,
  type AppConfig,
} from "../../core/ipc/coreApi";

export function AppsSettings() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [newDir, setNewDir] = useState("");
  const [keywordsText, setKeywordsText] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    void getAppConfig().then((cfg) => {
      setConfig(cfg);
      setKeywordsText(cfg.apps.excludedKeywords.join(", "));
    });
  }, []);

  const persistApps = (patch: Partial<AppConfig["apps"]>) => {
    const next: AppConfig = {
      ...config,
      apps: { ...config.apps, ...patch },
    };
    setConfig(next);
    void saveAppConfig(next).then((saved) => setConfig(saved));
  };

  const handleAddDir = () => {
    const trimmed = newDir.trim();
    if (!trimmed) return;
    if (config.apps.extraDirs.includes(trimmed)) {
      setNewDir("");
      return;
    }
    persistApps({ extraDirs: [...config.apps.extraDirs, trimmed] });
    setNewDir("");
  };

  const handleRemoveDir = (dir: string) => {
    persistApps({
      extraDirs: config.apps.extraDirs.filter((d) => d !== dir),
    });
  };

  const handleApplyKeywords = () => {
    const parsed = keywordsText
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    persistApps({ excludedKeywords: parsed });
    setStatus("Filter updated & re-indexing");
    setTimeout(() => setStatus(null), 1800);
  };

  const handleReindex = async () => {
    if (isTauriRuntime()) {
      await invoke("apps_refresh");
    }
    setStatus("Re-indexing applications...");
    setTimeout(() => setStatus(null), 1800);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1.5 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.07]">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-white/75">Max Search Results</span>
            <span className="font-mono text-white/55">
              {config.apps.maxResults}
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={50}
            step={1}
            value={config.apps.maxResults}
            onChange={(e) =>
              persistApps({ maxResults: Number(e.target.value) })
            }
            className="w-full h-1.5 accent-sky-400 cursor-pointer"
          />
        </div>

        <div className="flex flex-col gap-1.5 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.07]">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-white/75">Suggestions (Empty Query)</span>
            <span className="font-mono text-white/55">
              {config.apps.emptyQueryLimit}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={15}
            step={1}
            value={config.apps.emptyQueryLimit}
            onChange={(e) =>
              persistApps({ emptyQueryLimit: Number(e.target.value) })
            }
            className="w-full h-1.5 accent-sky-400 cursor-pointer"
          />
        </div>
      </div>

      <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-white/85">
            Extra Scan Folders
          </span>
          <button
            type="button"
            onClick={() => void handleReindex()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[11px] text-white/80"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Re-index</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={newDir}
            onChange={(e) => setNewDir(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") handleAddDir();
            }}
            placeholder="C:\PortableApps"
            className="flex-1 px-2.5 py-1.5 rounded-md bg-black/30 border border-white/[0.08] text-[12px] font-mono text-white/90 placeholder:text-white/30 outline-none focus:border-white/25"
          />
          <button
            type="button"
            onClick={handleAddDir}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-[11.5px] font-medium text-white"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>

        {config.apps.extraDirs.length > 0 && (
          <div className="space-y-1">
            {config.apps.extraDirs.map((dir) => (
              <div
                key={dir}
                className="flex items-center justify-between gap-2 px-2.5 py-1 rounded bg-black/25 border border-white/[0.06] text-[11.5px] font-mono text-white/75"
              >
                <span className="truncate">{dir}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveDir(dir)}
                  className="text-white/40 hover:text-rose-300 transition-colors shrink-0"
                  aria-label={`Remove ${dir}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-white/85">
            Excluded Keywords (comma-separated)
          </span>
          <button
            type="button"
            onClick={handleApplyKeywords}
            className="px-2 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.14] text-[11px] font-medium text-white/85"
          >
            Apply
          </button>
        </div>
        <input
          type="text"
          value={keywordsText}
          onChange={(e) => setKeywordsText(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") handleApplyKeywords();
          }}
          className="w-full px-2.5 py-1.5 rounded-md bg-black/30 border border-white/[0.08] text-[11.5px] text-white/85 outline-none focus:border-white/25"
        />
      </div>

      {status && (
        <p className="text-[11.5px] text-sky-300/90 px-1">{status}</p>
      )}
    </div>
  );
}
