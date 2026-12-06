import { invoke } from "@tauri-apps/api/core";
import { Gamepad2 } from "lucide-react";
import type { CastModule, ModuleAction, ModuleResultItem } from "../../core/contracts/module";
import { hideLauncherWindow, isTauriRuntime } from "../../core/ipc/coreApi";
import { searchCrossLanguage } from "../../core/utils/keyboardLayout";
import { SteamSettings } from "./SteamSettings";

const steamIconCache = new Map<string, string>();

export function getCachedSteamIcon(appId: string): string | undefined {
  return steamIconCache.get(appId);
}

export function createSteamActions(appId: string): ModuleAction[] {
  return [
    {
      id: "play",
      title: "Play Game",
      shortcut: "↵",
      perform: async () => {
        await invoke("steam_launch", { appId });
        await hideLauncherWindow();
      },
    },
    {
      id: "library",
      title: "Open in Steam Library",
      perform: async () => {
        await invoke("steam_open_library", { appId });
        await hideLauncherWindow();
      },
    },
    {
      id: "folder",
      title: "Open Install Folder",
      perform: async () => {
        await invoke("steam_open_folder", { appId });
        await hideLauncherWindow();
      },
    },
    {
      id: "store",
      title: "Open Store Page",
      perform: async () => {
        await invoke("steam_open_store", { appId });
        await hideLauncherWindow();
      },
    },
    {
      id: "copy-id",
      title: "Copy App ID",
      perform: async () => {
        await navigator.clipboard?.writeText(appId);
      },
    },
  ];
}

interface SteamGameResult {
  appId: string;
  name: string;
  subtitle: string;
  sizeLabel: string;
  installPath: string;
  score: number;
  icon?: string | null;
}

export const steamModule: CastModule = {
  id: "steam",
  name: "Steam Games",
  version: "0.1.0",
  description: "Search and launch installed Steam games",
  icon: <Gamepad2 className="w-4 h-4 text-indigo-300/90" strokeWidth={1.75} />,
  renderSettings: () => <SteamSettings />,
  async search({ query, signal }): Promise<ModuleResultItem[]> {
    if (!isTauriRuntime()) {
      return [];
    }

    const games = await searchCrossLanguage(
      query,
      (q) => invoke<SteamGameResult[]>("steam_search", { query: q }),
      (game) => game.appId,
      (game) => game.score,
    );

    if (signal.aborted) {
      return [];
    }

    return games.map((game) => {
      if (game.icon) {
        steamIconCache.set(game.appId, game.icon);
      }
      return {
        id: `steam:${game.appId}`,
        moduleId: "steam",
        title: game.name,
        subtitle: game.subtitle,
        accessory: "Steam",
        icon: game.icon ? (
          <img
            src={game.icon}
            alt=""
            draggable={false}
            className="w-6 h-6 object-cover rounded-[4px]"
          />
        ) : (
          <Gamepad2 className="w-4 h-4 text-indigo-300/85" strokeWidth={1.75} />
        ),
        score: game.score,
        actions: createSteamActions(game.appId),
      };
    });
  },
};
