import { useEffect, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  AppWindow,
  Code2,
  Folder,
  Gamepad2,
  Globe,
  Music,
  Settings,
  Terminal,
} from "lucide-react";
import type { CastModule, ModuleResultItem } from "../../core/contracts/module";
import { hideLauncherWindow, isTauriRuntime } from "../../core/ipc/coreApi";
import { searchCrossLanguage } from "../../core/utils/keyboardLayout";
import { AppsSettings } from "./AppsSettings";

interface AppSearchResult {
  id: string;
  name: string;
  subtitle: string;
  source: string;
  score: number;
  icon?: string | null;
}

const iconCache = new Map<string, string | null>();
const pendingIcons = new Map<string, Promise<string | null>>();

function fetchAppIcon(appId: string): Promise<string | null> {
  if (iconCache.has(appId)) {
    return Promise.resolve(iconCache.get(appId) ?? null);
  }
  const existing = pendingIcons.get(appId);
  if (existing) {
    return existing;
  }

  const req = invoke<string | null>("apps_get_icon", { id: appId })
    .then((dataUri) => {
      const normalized = dataUri ?? null;
      iconCache.set(appId, normalized);
      return normalized;
    })
    .catch(() => null)
    .finally(() => {
      pendingIcons.delete(appId);
    });

  pendingIcons.set(appId, req);
  return req;
}

function getFallbackIcon(name: string, subtitle: string): ReactNode {
  const text = `${name} ${subtitle}`.toLowerCase();
  if (
    text.includes("terminal") ||
    text.includes("powershell") ||
    text.includes("cmd") ||
    text.includes("command prompt") ||
    text.includes("bash")
  ) {
    return <Terminal className="w-4 h-4 text-emerald-300/85" strokeWidth={1.75} />;
  }
  if (
    text.includes("code") ||
    text.includes("studio") ||
    text.includes("idea") ||
    text.includes("git") ||
    text.includes("python") ||
    text.includes("node") ||
    text.includes("antigravity")
  ) {
    return <Code2 className="w-4 h-4 text-sky-300/85" strokeWidth={1.75} />;
  }
  if (
    text.includes("chrome") ||
    text.includes("firefox") ||
    text.includes("edge") ||
    text.includes("opera") ||
    text.includes("brave") ||
    text.includes("browser")
  ) {
    return <Globe className="w-4 h-4 text-blue-300/85" strokeWidth={1.75} />;
  }
  if (
    text.includes("steam") ||
    text.includes("epic") ||
    text.includes("battle.net") ||
    text.includes("game") ||
    text.includes("launcher")
  ) {
    return <Gamepad2 className="w-4 h-4 text-purple-300/85" strokeWidth={1.75} />;
  }
  if (
    text.includes("settings") ||
    text.includes("control panel") ||
    text.includes("параметры") ||
    text.includes("панель управления") ||
    text.includes("registry")
  ) {
    return <Settings className="w-4 h-4 text-amber-300/85" strokeWidth={1.75} />;
  }
  if (
    text.includes("spotify") ||
    text.includes("music") ||
    text.includes("vlc") ||
    text.includes("player") ||
    text.includes("audio")
  ) {
    return <Music className="w-4 h-4 text-pink-300/85" strokeWidth={1.75} />;
  }
  if (text.includes("explorer") || text.includes("проводник") || text.includes("7-zip")) {
    return <Folder className="w-4 h-4 text-yellow-300/85" strokeWidth={1.75} />;
  }
  return <AppWindow className="w-4 h-4 text-white/75" strokeWidth={1.75} />;
}

interface AppIconProps {
  appId: string;
  initialIcon?: string | null;
  name: string;
  subtitle: string;
}

export function AppIcon({ appId, initialIcon, name, subtitle }: AppIconProps) {
  if (initialIcon) {
    iconCache.set(appId, initialIcon);
  }

  const [iconSrc, setIconSrc] = useState<string | null>(
    () => initialIcon ?? iconCache.get(appId) ?? null,
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (initialIcon) {
      iconCache.set(appId, initialIcon);
      setIconSrc(initialIcon);
      return;
    }

    if (iconCache.has(appId)) {
      setIconSrc(iconCache.get(appId) ?? null);
      return;
    }

    let mounted = true;
    void fetchAppIcon(appId).then((resolved) => {
      if (mounted) {
        setIconSrc(resolved);
      }
    });

    return () => {
      mounted = false;
    };
  }, [appId, initialIcon]);

  if (iconSrc && !failed) {
    return (
      <img
        src={iconSrc}
        alt=""
        draggable={false}
        onError={() => setFailed(true)}
        className="w-6 h-6 object-contain rounded-[4px]"
      />
    );
  }

  return <>{getFallbackIcon(name, subtitle)}</>;
}

export const appsModule: CastModule = {
  id: "apps",
  name: "Applications",
  version: "0.1.0",
  description: "Search and launch installed Windows programs",
  icon: <AppWindow className="w-4 h-4 text-sky-300/90" strokeWidth={1.75} />,
  renderSettings: () => <AppsSettings />,
  async search({ query, signal }): Promise<ModuleResultItem[]> {
    if (!isTauriRuntime()) {
      return [];
    }

    const results = await searchCrossLanguage(
      query,
      (q) => invoke<AppSearchResult[]>("apps_search", { query: q }),
      (app) => app.id,
      (app) => app.score,
    );

    if (signal.aborted) {
      return [];
    }

    return results.map((app) => ({
      id: `apps:${app.id}`,
      moduleId: "apps",
      title: app.name,
      subtitle: app.subtitle,
      accessory: app.source,
      icon: (
        <AppIcon
          appId={app.id}
          initialIcon={app.icon}
          name={app.name}
          subtitle={app.subtitle}
        />
      ),
      score: app.score,
      actions: [
        {
          id: "launch",
          title: "Open Application",
          perform: async () => {
            await invoke("apps_launch", { id: app.id });
            await hideLauncherWindow();
          },
        },
      ],
    }));
  },
};
