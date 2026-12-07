import { useEffect, useRef } from "react";
import {
  Boxes,
  CornerDownLeft,
  Info,
  LayoutGrid,
  SearchX,
} from "lucide-react";
import type { ModuleResultItem } from "../contracts/module";
import { getQueryVariants } from "../utils/keyboardLayout";
import { matchesInfoQuery } from "./AboutPanel";

export interface SearchVisibleSections {
  favoriteItems: ModuleResultItem[];
  resultItems: ModuleResultItem[];
  quickItems: ModuleResultItem[];
  allItems: ModuleResultItem[];
}

const MODULES_KEYWORDS = ["modules", "extensions", "plugins", "модули"];

export function getSearchVisibleItems(
  query: string,
  moduleItems: ModuleResultItem[],
  onOpenModules: () => void,
  favoriteItems: ModuleResultItem[] = [],
): SearchVisibleSections {
  const trimmed = query.trim().toLowerCase();
  const openModulesItem: ModuleResultItem = {
    id: "core:modules",
    moduleId: "core",
    title: "Modules",
    subtitle: "Browse and manage connected modules",
    accessory: "Ctrl+M",
    icon: <LayoutGrid className="w-4 h-4 text-white/75" strokeWidth={1.75} />,
    actions: [
      {
        id: "open",
        title: "Open Modules",
        perform: onOpenModules,
      },
    ],
  };

  const openInfoItem: ModuleResultItem = {
    id: "core:info",
    moduleId: "core",
    title: "Keyline Info",
    subtitle: "Version, runtime mode, modules & repository",
    accessory: "Info",
    icon: <Info className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
    actions: [
      {
        id: "open-info",
        title: "Open Info",
        perform: () => {
          window.dispatchEvent(new CustomEvent("keyline:open-info"));
        },
      },
    ],
  };

  const variants = getQueryVariants(query);
  const showQuickModules =
    trimmed.length === 0 ||
    variants.some((v) => MODULES_KEYWORDS.some((kw) => kw.includes(v)));
  const showQuickInfo = matchesInfoQuery(query);

  const visibleFavorites = trimmed.length === 0 ? favoriteItems : [];
  const resultItems = moduleItems;
  const quickItems = [
    ...(showQuickInfo ? [openInfoItem] : []),
    ...(showQuickModules ? [openModulesItem] : []),
  ];
  const allItems = [...visibleFavorites, ...resultItems, ...quickItems];

  return {
    favoriteItems: visibleFavorites,
    resultItems,
    quickItems,
    allItems,
  };
}

interface SearchViewProps {
  query: string;
  sections: SearchVisibleSections;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onExecuteItem: (item: ModuleResultItem) => void;
  onOpenModules: () => void;
  totalModules: number;
}

export function SearchView({
  query,
  sections,
  selectedIndex,
  onSelectIndex,
  onExecuteItem,
  onOpenModules,
  totalModules,
}: SearchViewProps) {
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { favoriteItems, resultItems, quickItems, allItems } = sections;
  const trimmed = query.trim();

  useEffect(() => {
    rowRefs.current[selectedIndex]?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex, allItems.length]);

  if (trimmed.length > 0 && allItems.length === 0) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center mb-3">
          <SearchX className="w-4 h-4 text-white/40" strokeWidth={1.75} />
        </div>
        <p className="text-[13px] font-medium text-white/75">
          No results for &ldquo;{trimmed}&rdquo;
        </p>
        <p className="mt-1 text-[12px] text-white/35">
          {totalModules === 0
            ? "No external modules connected yet"
            : "Try another query or inspect installed modules"}
        </p>
        <button
          type="button"
          onClick={onOpenModules}
          className="mt-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.09] text-[12px] font-medium text-white/80 hover:text-white transition-colors"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          Open Modules
        </button>
      </main>
    );
  }

  let flatIndex = 0;

  const renderRow = (item: ModuleResultItem) => {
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
        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
          isSelected
            ? "bg-white/[0.09] text-white"
            : "text-white/80 hover:bg-white/[0.05]"
        }`}
      >
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
            isSelected
              ? "bg-white/[0.1] border-white/[0.14]"
              : "bg-white/[0.05] border-white/[0.07]"
          }`}
        >
          {item.icon ?? (
            <Boxes className="w-4 h-4 text-white/55" strokeWidth={1.75} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="text-[13.5px] font-medium text-white/90 truncate">
            {item.title}
          </div>
          {item.subtitle && (
            <div className="text-[12px] text-white/45 truncate">
              {item.subtitle}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {item.accessory && (
            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.08] text-[11px] font-mono text-white/50">
              {item.accessory}
            </span>
          )}
          {isSelected && (
            <CornerDownLeft className="w-3.5 h-3.5 text-white/45" />
          )}
        </div>
      </button>
    );
  };

  return (
    <main className="flex-1 overflow-y-auto cast-scroll px-2.5 py-2">
      {favoriteItems.length > 0 && (
        <section className="mb-2">
          <div className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-amber-300/65">
            Favorites
          </div>
          <div className="space-y-0.5">{favoriteItems.map(renderRow)}</div>
        </section>
      )}

      {resultItems.length > 0 && (
        <section className="mb-2">
          <div className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-white/35">
            {trimmed.length > 0 ? "Results" : "Suggestions"}
          </div>
          <div className="space-y-0.5">{resultItems.map(renderRow)}</div>
        </section>
      )}

      {quickItems.length > 0 && (
        <section>
          <div className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-white/35">
            Quick Access
          </div>
          <div className="space-y-0.5">{quickItems.map(renderRow)}</div>
        </section>
      )}

      {trimmed.length === 0 && totalModules === 0 && (
        <div className="mt-3 mx-1 px-3.5 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center shrink-0">
            <Boxes className="w-4 h-4 text-white/40" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-white/70">
              0 external modules connected — ready to extend
            </p>
            <p className="text-[11.5px] text-white/35 truncate">
              Register frontend or backend modules to populate search results
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
