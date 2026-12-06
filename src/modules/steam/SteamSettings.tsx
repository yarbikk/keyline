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

export function SteamSettings() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [steamPath, setSteamPath] = useState("");
  const [newLib, setNewLib] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    void getAppConfig().then((cfg) => {
      setConfig(cfg);
      setSteamPath(cfg.steam.steamPathOverride);
    });
  }, []);

  const persistSteam = (patch: Partial<AppConfig["steam"]>) => {
    const next: AppConfig = {
      ...config,
      steam: { ...config.steam, ...patch },
    };
    setConfig(next);
    void saveAppConfig(next).then((saved) => setConfig(saved));
  };

  const handleSaveSteamPath = () => {
    persistSteam({ steamPathOverride: steamPath.trim() });
    setStatus("Steam path updated & refreshing");
    setTimeout(() => setStatus(null), 1800);
  };

  const handleAddLibrary = () => {
    const trimmed = newLib.trim();
    if (!trimmed) return;
    if (config.steam.extraLibraries.includes(trimmed)) {
      setNewLib("");
      return;
    }
    persistSteam({
      extraLibraries: [...config.steam.extraLibraries, trimmed],
    });
    setNewLib("");
  };

  const handleRemoveLibrary = (lib: string) => {
    persistSteam({
      extraLibraries: config.steam.extraLibraries.filter((l) => l !== lib),
    });
  };

  const handleRefresh = async () => {
    if (isTauriRuntime()) {
      await invoke("steam_refresh");
    }
    setStatus("Refreshing Steam libraries...");
    setTimeout(() => setStatus(null), 1800);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1.5 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.07]">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-white/75">Max Game Results</span>
            <span className="font-mono text-white/55">
              {config.steam.maxResults}
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={50}
            step={1}
            value={config.steam.maxResults}
            onChange={(e) =>
              persistSteam({ maxResults: Number(e.target.value) })
            }
            className="w-full h-1.5 accent-indigo-400 cursor-pointer"
          />
        </div>

        <div className="flex flex-col gap-1.5 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.07]">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-white/75">Suggestions (Empty Query)</span>
            <span className="font-mono text-white/55">
              {config.steam.emptyQueryLimit}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            step={1}
            value={config.steam.emptyQueryLimit}
            onChange={(e) =>
              persistSteam({ emptyQueryLimit: Number(e.target.value) })
            }
            className="w-full h-1.5 accent-indigo-400 cursor-pointer"
          />
        </div>
      </div>

      <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-white/85">
            Steam Folder Override (leave empty for auto-detect)
          </span>
          <button
            type="button"
            onClick={handleSaveSteamPath}
            className="px-2 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.14] text-[11px] font-medium text-white/85"
          >
            Save
          </button>
        </div>
        <input
          type="text"
          value={steamPath}
          onChange={(e) => setSteamPath(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") handleSaveSteamPath();
          }}
          placeholder="Auto (HKCU\Software\Valve\Steam)"
          className="w-full px-2.5 py-1.5 rounded-md bg-black/30 border border-white/[0.08] text-[12px] font-mono text-white/90 placeholder:text-white/30 outline-none focus:border-white/25"
        />
      </div>

      <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-white/85">
            Extra Steam Library Folders
          </span>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[11px] text-white/80"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={newLib}
            onChange={(e) => setNewLib(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") handleAddLibrary();
            }}
            placeholder="E:\SteamLibrary"
            className="flex-1 px-2.5 py-1.5 rounded-md bg-black/30 border border-white/[0.08] text-[12px] font-mono text-white/90 placeholder:text-white/30 outline-none focus:border-white/25"
          />
          <button
            type="button"
            onClick={handleAddLibrary}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-[11.5px] font-medium text-white"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>

        {config.steam.extraLibraries.length > 0 && (
          <div className="space-y-1">
            {config.steam.extraLibraries.map((lib) => (
              <div
                key={lib}
                className="flex items-center justify-between gap-2 px-2.5 py-1 rounded bg-black/25 border border-white/[0.06] text-[11.5px] font-mono text-white/75"
              >
                <span className="truncate">{lib}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveLibrary(lib)}
                  className="text-white/40 hover:text-rose-300 transition-colors shrink-0"
                  aria-label={`Remove ${lib}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {status && (
        <p className="text-[11.5px] text-indigo-300/90 px-1">{status}</p>
      )}
    </div>
  );
}
