import { Bookmark, Globe, Search } from "lucide-react";
import type { CastModule, ModuleResultItem } from "../../core/contracts/module";
import { hideLauncherWindow, openExternalUrl } from "../../core/ipc/coreApi";
import { matchesAnyVariant, ruToEn } from "../../core/utils/keyboardLayout";
import { WebSearchSettingsPanel } from "./WebSearchSettings";
import { webSearchSettingsStore, type SearchEngineId } from "./settingsStore";

const IGNORED_FILE_EXTENSIONS = new Set([
  "exe",
  "lnk",
  "msc",
  "cpl",
  "dll",
  "bat",
  "cmd",
  "msi",
  "sys",
  "ini",
  "log",
  "txt",
  "json",
  "png",
  "jpg",
  "jpeg",
  "svg",
  "zip",
  "rar",
  "7z",
]);

interface SearchPrefixDef {
  prefixes: string[];
  name: string;
  buildUrl: (query: string) => string;
}

const SEARCH_PREFIXES: SearchPrefixDef[] = [
  {
    prefixes: ["g", "г"],
    name: "Google",
    buildUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    prefixes: ["yt", "ют"],
    name: "YouTube",
    buildUrl: (q) =>
      `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  },
  {
    prefixes: ["gh"],
    name: "GitHub",
    buildUrl: (q) => `https://github.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    prefixes: ["tr", "пер"],
    name: "Google Translate",
    buildUrl: (q) =>
      `https://translate.google.com/?sl=auto&tl=ru&text=${encodeURIComponent(q)}`,
  },
  {
    prefixes: ["wiki", "вики"],
    name: "Wikipedia",
    buildUrl: (q) =>
      `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`,
  },
  {
    prefixes: ["ddg"],
    name: "DuckDuckGo",
    buildUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
  {
    prefixes: ["ya", "я"],
    name: "Yandex",
    buildUrl: (q) => `https://ya.ru/search/?text=${encodeURIComponent(q)}`,
  },
];

const ENGINE_BUILDERS: Record<
  SearchEngineId,
  { name: string; buildUrl: (q: string) => string }
> = {
  google: {
    name: "Google",
    buildUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  },
  duckduckgo: {
    name: "DuckDuckGo",
    buildUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
  yandex: {
    name: "Yandex",
    buildUrl: (q) => `https://ya.ru/search/?text=${encodeURIComponent(q)}`,
  },
  bing: {
    name: "Bing",
    buildUrl: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
  },
};

function tryParseDirectUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }

  const candidate = /[а-яё]/i.test(trimmed) ? ruToEn(trimmed) : trimmed;

  if (/^https?:\/\/\S+$/i.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      return parsed.href;
    } catch {
      return null;
    }
  }

  if (/^localhost(:\d{1,5})?(\/.*)?$/i.test(candidate)) {
    return `http://${candidate}`;
  }

  if (/^\d{1,3}(\.\d{1,3}){3}(:\d{1,5})?(\/.*)?$/.test(candidate)) {
    return `http://${candidate}`;
  }

  const domainMatch = candidate.match(
    /^([a-z0-9-]+(?:\.[a-z0-9-]+)+)(:\d{1,5})?(\/.*)?$/i,
  );
  if (!domainMatch) {
    return null;
  }

  const host = domainMatch[1].toLowerCase();
  const tld = host.split(".").pop() ?? "";
  if (tld.length < 2 || tld.length > 10 || !/^[a-z]+$/.test(tld)) {
    return null;
  }
  if (IGNORED_FILE_EXTENSIONS.has(tld) && !domainMatch[3]) {
    return null;
  }

  try {
    const parsed = new URL(`https://${candidate}`);
    return parsed.href;
  } catch {
    return null;
  }
}

async function openUrlAndHide(url: string): Promise<void> {
  await openExternalUrl(url);
  await hideLauncherWindow();
}

function makeUrlActions(url: string, primaryTitle = "Open in Browser") {
  return [
    {
      id: "open-url",
      title: primaryTitle,
      shortcut: "↵",
      perform: () => openUrlAndHide(url),
    },
    {
      id: "copy-url",
      title: "Copy URL",
      perform: async () => {
        await navigator.clipboard?.writeText(url);
      },
    },
  ];
}

export const webSearchModule: CastModule = {
  id: "web-search",
  name: "Web Search & Quicklinks",
  version: "0.1.0",
  description:
    "Open URLs directly without prefixes, search engines (g, yt, gh, tr) & quicklinks",
  icon: <Globe className="w-4 h-4 text-emerald-300" strokeWidth={1.75} />,
  renderSettings: () => <WebSearchSettingsPanel />,
  search({ query }): ModuleResultItem[] {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }

    const cfg = webSearchSettingsStore.get();
    const results: ModuleResultItem[] = [];
    let matchedDirectUrl = false;
    let matchedPrefix = false;

    // 1. Direct URL detection (no prefix required)
    if (cfg.enableDirectUrls) {
      const directUrl = tryParseDirectUrl(trimmed);
      if (directUrl) {
        matchedDirectUrl = true;
        results.push({
          id: "web:direct-url",
          moduleId: "web-search",
          title: `Open ${trimmed}`,
          subtitle: directUrl,
          accessory: "URL",
          score: 950,
          icon: <Globe className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
          actions: makeUrlActions(directUrl),
        });
      }
    }

    // 2. Search prefixes ("g query", "yt query", "gh query", etc.)
    if (cfg.enablePrefixes) {
      const spaceIdx = trimmed.search(/\s+/);
      if (spaceIdx > 0) {
        const prefixToken = trimmed.slice(0, spaceIdx).toLowerCase();
        const rest = trimmed.slice(spaceIdx).trim();
        if (rest.length > 0) {
          for (const def of SEARCH_PREFIXES) {
            if (def.prefixes.includes(prefixToken)) {
              matchedPrefix = true;
              const targetUrl = def.buildUrl(rest);
              results.push({
                id: `web:prefix:${def.name}`,
                moduleId: "web-search",
                title: `Search ${def.name} for "${rest}"`,
                subtitle: targetUrl,
                accessory: def.name,
                score: 900,
                icon: (
                  <Search
                    className="w-4 h-4 text-emerald-300"
                    strokeWidth={1.75}
                  />
                ),
                actions: makeUrlActions(targetUrl, `Search ${def.name}`),
              });
              break;
            }
          }
        }
      }
    }

    // 3. Quicklinks matching
    for (const ql of cfg.quicklinks) {
      if (matchesAnyVariant(`${ql.title} ${ql.keyword} ${ql.url}`, trimmed)) {
        results.push({
          id: `web:quicklink:${ql.id}`,
          moduleId: "web-search",
          title: ql.title,
          subtitle: ql.url,
          accessory: "Quicklink",
          score: 710,
          icon: (
            <Bookmark className="w-4 h-4 text-amber-300" strokeWidth={1.75} />
          ),
          actions: makeUrlActions(ql.url),
        });
      }
    }

    // 4. Fallback search in default engine
    if (
      cfg.enableFallbackSearch &&
      !matchedDirectUrl &&
      !matchedPrefix &&
      trimmed.length >= 2
    ) {
      const engine = ENGINE_BUILDERS[cfg.defaultEngine] ?? ENGINE_BUILDERS.google;
      const targetUrl = engine.buildUrl(trimmed);
      results.push({
        id: "web:fallback",
        moduleId: "web-search",
        title: `Search ${engine.name} for "${trimmed}"`,
        subtitle: targetUrl,
        accessory: engine.name,
        score: 120,
        icon: <Search className="w-4 h-4 text-white/60" strokeWidth={1.75} />,
        actions: makeUrlActions(targetUrl, `Search ${engine.name}`),
      });
    }

    return results;
  },
};
