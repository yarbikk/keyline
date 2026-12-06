import { useEffect, useState } from "react";
import type {
  CastModule,
  ModuleId,
  ModuleResultItem,
} from "../contracts/module";

export interface UseModuleSearchResult {
  items: ModuleResultItem[];
  isSearching: boolean;
}

export function useModuleSearch(
  query: string,
  modules: readonly CastModule[],
  disabledIds: ReadonlySet<ModuleId>,
): UseModuleSearchResult {
  const [items, setItems] = useState<ModuleResultItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const searchableModules = modules.filter(
      (mod) => !disabledIds.has(mod.id) && typeof mod.search === "function",
    );

    if (searchableModules.length === 0) {
      setItems([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    setIsSearching(true);

    void Promise.all(
      searchableModules.map(async (mod) => {
        try {
          const result = await mod.search?.({ query, signal });
          return Array.isArray(result) ? result : [];
        } catch {
          return [];
        }
      }),
    ).then((groups) => {
      if (signal.aborted) {
        return;
      }
      const merged = groups
        .flat()
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
      setItems(merged);
      setIsSearching(false);
    });

    return () => {
      controller.abort();
    };
  }, [query, modules, disabledIds]);

  return { items, isSearching };
}
