import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  useWebSearchSettings,
  webSearchSettingsStore,
  type SearchEngineId,
} from "./settingsStore";

const ENGINES: { id: SearchEngineId; label: string }[] = [
  { id: "google", label: "Google" },
  { id: "duckduckgo", label: "DuckDuckGo" },
  { id: "yandex", label: "Yandex" },
  { id: "bing", label: "Bing" },
];

export function WebSearchSettingsPanel() {
  const settings = useWebSearchSettings();
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [keyword, setKeyword] = useState("");

  const handleAdd = () => {
    if (!title.trim() || !url.trim()) return;
    webSearchSettingsStore.addQuicklink(title, url, keyword);
    setTitle("");
    setUrl("");
    setKeyword("");
  };

  const renderToggle = (
    label: string,
    hint: string,
    checked: boolean,
    onChange: (next: boolean) => void,
  ) => (
    <div className="px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-3">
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
      <div className="space-y-1.5">
        {renderToggle(
          "Direct URLs (no prefix needed)",
          "Detect github.com, https://..., localhost:3000 automatically",
          settings.enableDirectUrls,
          (v) => webSearchSettingsStore.update({ enableDirectUrls: v }),
        )}
        {renderToggle(
          "Search Prefixes",
          "g (Google), yt (YouTube), gh (GitHub), tr (Translate), wiki, ddg, ya",
          settings.enablePrefixes,
          (v) => webSearchSettingsStore.update({ enablePrefixes: v }),
        )}
        {renderToggle(
          "Fallback Web Search",
          "Show Search in default engine at bottom of results",
          settings.enableFallbackSearch,
          (v) => webSearchSettingsStore.update({ enableFallbackSearch: v }),
        )}
      </div>

      <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-2">
        <p className="text-[12px] font-medium text-white/80">
          Default Search Engine
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {ENGINES.map((engine) => (
            <button
              key={engine.id}
              type="button"
              onClick={() =>
                webSearchSettingsStore.update({ defaultEngine: engine.id })
              }
              className={`px-2 py-1.5 rounded-md border text-[11.5px] font-medium transition-colors ${
                settings.defaultEngine === engine.id
                  ? "bg-emerald-500/20 border-emerald-400/45 text-emerald-200"
                  : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-white/65"
              }`}
            >
              {engine.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-2">
        <p className="text-[12px] font-medium text-white/85">Quicklinks</p>

        <div className="space-y-1">
          {settings.quicklinks.map((ql) => (
            <div
              key={ql.id}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-black/25 border border-white/[0.06]"
            >
              <div className="min-w-0">
                <span className="text-[12px] font-medium text-white/85">
                  {ql.title}
                </span>
                <span className="ml-2 text-[11px] font-mono text-white/40 truncate">
                  {ql.url}
                </span>
              </div>
              <button
                type="button"
                onClick={() => webSearchSettingsStore.removeQuicklink(ql.id)}
                title="Remove quicklink"
                className="p-1 rounded text-white/40 hover:text-rose-300 hover:bg-white/[0.07]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-12 gap-1.5 pt-1">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Name"
            className="col-span-3 px-2 py-1 rounded bg-black/30 border border-white/[0.1] text-[11.5px] text-white/85 placeholder:text-white/30 outline-none"
          />
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            className="col-span-5 px-2 py-1 rounded bg-black/30 border border-white/[0.1] text-[11.5px] font-mono text-white/85 placeholder:text-white/30 outline-none"
          />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Keywords"
            className="col-span-3 px-2 py-1 rounded bg-black/30 border border-white/[0.1] text-[11.5px] text-white/85 placeholder:text-white/30 outline-none"
          />
          <button
            type="button"
            onClick={handleAdd}
            title="Add Quicklink"
            className="col-span-1 flex items-center justify-center rounded bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
