import { invoke } from "@tauri-apps/api/core";
import {
  Activity,
  Cpu,
  Database,
  FolderOpen,
  Globe,
  HardDrive,
  Lock,
  MonitorCog,
  Moon,
  Network,
  Power,
  RefreshCw,
  RotateCcw,
  Scissors,
  Settings,
  ShieldAlert,
  Skull,
  Terminal,
  Trash2,
  Volume2,
  Wrench,
} from "lucide-react";
import type { ReactNode } from "react";
import type { CastModule, ModuleAction, ModuleResultItem } from "../../core/contracts/module";
import { hideLauncherWindow, isTauriRuntime } from "../../core/ipc/coreApi";
import {
  getQueryVariants,
  matchesAnyVariant,
} from "../../core/utils/keyboardLayout";
import { analyzeCmdQuery, type CmdExecutionMode } from "./cmdRunner";
import { WindowsUtilitiesSettingsPanel } from "./WindowsUtilitiesSettings";
import {
  windowsUtilitiesSettingsStore,
  type WindowsUtilitiesSettings,
} from "./settingsStore";

interface ProcessSummary {
  name: string;
  count: number;
  memoryKb: number;
}

interface WinUtilityDef {
  id: string;
  category: keyof WindowsUtilitiesSettings;
  title: string;
  subtitle: string;
  accessory: string;
  keywords: string;
  score: number;
  confirmMessage?: string;
  icon: ReactNode;
}

const WIN_UTILITIES: WinUtilityDef[] = [
  // System Tools
  {
    id: "taskmgr",
    category: "systemTools",
    title: "Task Manager",
    subtitle: "Inspect running apps, CPU, GPU and memory usage",
    accessory: "Windows",
    keywords: "task manager taskmgr диспетчер задач процессы",
    score: 760,
    icon: <Activity className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
  },
  {
    id: "devmgmt",
    category: "systemTools",
    title: "Device Manager",
    subtitle: "Manage hardware devices and drivers (devmgmt.msc)",
    accessory: "Windows",
    keywords: "device manager devmgmt диспетчер устройств драйверы",
    score: 740,
    icon: <Cpu className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
  },
  {
    id: "diskmgmt",
    category: "systemTools",
    title: "Disk Management",
    subtitle: "View and partition drives and volumes (diskmgmt.msc)",
    accessory: "Windows",
    keywords: "disk management diskmgmt управление дисками разделы диски",
    score: 740,
    icon: <HardDrive className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
  },
  {
    id: "services",
    category: "systemTools",
    title: "Services",
    subtitle: "Start, stop and configure Windows services (services.msc)",
    accessory: "Windows",
    keywords: "services службы сервис windows",
    score: 730,
    icon: <MonitorCog className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
  },
  {
    id: "regedit",
    category: "systemTools",
    title: "Registry Editor",
    subtitle: "Open Windows Registry Editor (regedit.exe)",
    accessory: "Windows",
    keywords: "registry editor regedit реестр редактор реестра",
    score: 730,
    icon: <Database className="w-4 h-4 text-amber-300" strokeWidth={1.75} />,
  },
  {
    id: "resmon",
    category: "systemTools",
    title: "Resource Monitor",
    subtitle: "Detailed CPU, disk, network and memory monitor",
    accessory: "Windows",
    keywords: "resource monitor resmon монитор ресурсов",
    score: 720,
    icon: <Activity className="w-4 h-4 text-emerald-300" strokeWidth={1.75} />,
  },
  {
    id: "msinfo32",
    category: "systemTools",
    title: "System Information",
    subtitle: "Hardware specs, BIOS and OS build (msinfo32)",
    accessory: "Windows",
    keywords: "system information msinfo32 сведения о системе характеристики",
    score: 720,
    icon: <Cpu className="w-4 h-4 text-indigo-300" strokeWidth={1.75} />,
  },
  {
    id: "env-vars",
    category: "systemTools",
    title: "Environment Variables",
    subtitle: "Edit user and system PATH and environment variables",
    accessory: "Windows",
    keywords: "environment variables path env переменные среды путь",
    score: 750,
    icon: <Wrench className="w-4 h-4 text-amber-300" strokeWidth={1.75} />,
  },
  {
    id: "control",
    category: "systemTools",
    title: "Control Panel",
    subtitle: "Open classic Windows Control Panel",
    accessory: "Windows",
    keywords: "control panel панель управления",
    score: 720,
    icon: <Settings className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
  },
  {
    id: "settings",
    category: "systemTools",
    title: "Windows Settings",
    subtitle: "Open Windows Settings (ms-settings:)",
    accessory: "Windows",
    keywords: "windows settings параметры настройки виндовс",
    score: 710,
    icon: <Settings className="w-4 h-4 text-blue-300" strokeWidth={1.75} />,
  },
  {
    id: "network",
    category: "systemTools",
    title: "Network Connections",
    subtitle: "Manage Ethernet, Wi-Fi and VPN adapters (ncpa.cpl)",
    accessory: "Windows",
    keywords: "network adapters ncpa wifi ethernet vpn сетевые подключения адаптеры",
    score: 720,
    icon: <Network className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />,
  },
  {
    id: "sound",
    category: "systemTools",
    title: "Sound Control Panel",
    subtitle: "Playback, recording devices and audio properties (mmsys.cpl)",
    accessory: "Windows",
    keywords: "sound audio mmsys микрофон звук динамики аудио",
    score: 720,
    icon: <Volume2 className="w-4 h-4 text-pink-300" strokeWidth={1.75} />,
  },
  {
    id: "programs",
    category: "systemTools",
    title: "Programs and Features",
    subtitle: "Uninstall or change installed programs (appwiz.cpl)",
    accessory: "Windows",
    keywords: "programs features appwiz uninstall удаление программ",
    score: 710,
    icon: <ShieldAlert className="w-4 h-4 text-amber-300" strokeWidth={1.75} />,
  },
  {
    id: "snip",
    category: "systemTools",
    title: "Screen Snip / Screenshot",
    subtitle: "Capture screenshot snipping overlay (ms-screenclip:)",
    accessory: "Windows",
    keywords: "screenshot snip clip screen ножницы скриншот снимок экрана",
    score: 740,
    icon: <Scissors className="w-4 h-4 text-emerald-300" strokeWidth={1.75} />,
  },

  // Power & Session
  {
    id: "lock",
    category: "powerActions",
    title: "Lock Workstation",
    subtitle: "Lock current Windows session immediately",
    accessory: "Power",
    keywords: "lock screen session блокировка заблокировать экран",
    score: 740,
    icon: <Lock className="w-4 h-4 text-amber-300" strokeWidth={1.75} />,
  },
  {
    id: "sleep",
    category: "powerActions",
    title: "Sleep PC",
    subtitle: "Put computer into sleep mode",
    accessory: "Power",
    keywords: "sleep suspend сон спящий режим",
    score: 710,
    icon: <Moon className="w-4 h-4 text-indigo-300" strokeWidth={1.75} />,
  },
  {
    id: "restart-explorer",
    category: "powerActions",
    title: "Restart Explorer",
    subtitle: "Restart Windows Explorer shell and taskbar",
    accessory: "Action",
    keywords: "restart explorer taskbar перезапуск проводник панель задач",
    score: 740,
    icon: <RefreshCw className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
  },
  {
    id: "restart",
    category: "powerActions",
    title: "Restart Windows",
    subtitle: "Immediately reboot the computer",
    accessory: "Power",
    keywords: "restart reboot pc перезагрузка перезагрузить пк",
    score: 680,
    confirmMessage: "Restart Windows now?",
    icon: <RotateCcw className="w-4 h-4 text-orange-300" strokeWidth={1.75} />,
  },
  {
    id: "shutdown",
    category: "powerActions",
    title: "Shut Down Windows",
    subtitle: "Immediately power off the computer",
    accessory: "Power",
    keywords: "shutdown poweroff turn off выключение выключить пк",
    score: 670,
    confirmMessage: "Shut down Windows now?",
    icon: <Power className="w-4 h-4 text-rose-400" strokeWidth={1.75} />,
  },

  // Quick Actions & Folders
  {
    id: "empty-bin",
    category: "quickFolders",
    title: "Empty Recycle Bin",
    subtitle: "Permanently delete all items in Windows Recycle Bin",
    accessory: "Action",
    keywords: "empty recycle bin trash очистить корзину корзина",
    score: 720,
    confirmMessage: "Permanently empty Recycle Bin?",
    icon: <Trash2 className="w-4 h-4 text-rose-300" strokeWidth={1.75} />,
  },
  {
    id: "flush-dns",
    category: "quickFolders",
    title: "Flush DNS Cache",
    subtitle: "Run ipconfig /flushdns silently",
    accessory: "Network",
    keywords: "flush dns cache ipconfig сбросить днс кэш",
    score: 730,
    icon: <Globe className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />,
  },
  {
    id: "open-appdata",
    category: "quickFolders",
    title: "Open AppData (Roaming)",
    subtitle: "Open %APPDATA% folder in File Explorer",
    accessory: "Folder",
    keywords: "appdata roaming folder аппдата папка",
    score: 720,
    icon: <FolderOpen className="w-4 h-4 text-yellow-300" strokeWidth={1.75} />,
  },
  {
    id: "open-localappdata",
    category: "quickFolders",
    title: "Open LocalAppData",
    subtitle: "Open %LOCALAPPDATA% folder in File Explorer",
    accessory: "Folder",
    keywords: "localappdata appdata local локал аппдата",
    score: 710,
    icon: <FolderOpen className="w-4 h-4 text-yellow-300" strokeWidth={1.75} />,
  },
  {
    id: "open-temp",
    category: "quickFolders",
    title: "Open Temp Folder",
    subtitle: "Open %TEMP% directory in File Explorer",
    accessory: "Folder",
    keywords: "temp folder cache темп временные файлы",
    score: 710,
    icon: <FolderOpen className="w-4 h-4 text-yellow-300" strokeWidth={1.75} />,
  },
  {
    id: "open-startup",
    category: "quickFolders",
    title: "Open Startup Folder",
    subtitle: "Open Windows shell:startup directory",
    accessory: "Folder",
    keywords: "startup autostart folder автозагрузка папка",
    score: 720,
    icon: <FolderOpen className="w-4 h-4 text-yellow-300" strokeWidth={1.75} />,
  },
  {
    id: "open-hosts",
    category: "quickFolders",
    title: "Open hosts Folder",
    subtitle: "Open C:\\Windows\\System32\\drivers\\etc",
    accessory: "Folder",
    keywords: "hosts etc drivers хостс",
    score: 710,
    icon: <FolderOpen className="w-4 h-4 text-yellow-300" strokeWidth={1.75} />,
  },
];

function formatMemory(kb: number): string {
  if (kb >= 1024 * 1024) {
    return `${(kb / (1024 * 1024)).toFixed(1)} GB`;
  }
  if (kb >= 1024) {
    return `${Math.round(kb / 1024)} MB`;
  }
  return `${kb} KB`;
}

function extractProcessFilter(query: string): string | null {
  const variants = getQueryVariants(query);
  for (const variant of variants) {
    const m = variant.match(/^(?:kill|убить|процесс|proc)(?:\s+(.*))?$/i);
    if (m) {
      return (m[1] ?? "").trim();
    }
  }
  return null;
}

export const windowsUtilitiesModule: CastModule = {
  id: "windows-utilities",
  name: "Windows Utilities",
  version: "0.1.0",
  description:
    "Windows system tools, power controls, quick folders, DNS/IP & process killer",
  icon: <MonitorCog className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />,
  renderSettings: () => <WindowsUtilitiesSettingsPanel />,
  async search({ query, signal }): Promise<ModuleResultItem[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return [];
    }

    const cfg = windowsUtilitiesSettingsStore.get();
    const results: ModuleResultItem[] = [];

    // 1. Catalog of Windows tools, power commands, and quick folders
    for (const item of WIN_UTILITIES) {
      if (!cfg[item.category]) {
        continue;
      }
      if (!matchesAnyVariant(`${item.title} ${item.keywords}`, trimmed)) {
        continue;
      }
      results.push({
        id: `winutils:${item.id}`,
        moduleId: "windows-utilities",
        title: item.title,
        subtitle: item.subtitle,
        accessory: item.accessory,
        score: item.score,
        icon: item.icon,
        actions: [
          {
            id: "run",
            title: "Run",
            shortcut: "↵",
            confirmMessage: item.confirmMessage,
            perform: async () => {
              if (isTauriRuntime()) {
                await invoke("winutils_run_action", { actionId: item.id });
              }
              await hideLauncherWindow();
            },
          },
        ],
      });
    }

    // 2. Copy Local IP
    if (
      cfg.quickFolders &&
      matchesAnyVariant("local ip address network айпи адрес сеть", trimmed) &&
      isTauriRuntime()
    ) {
      const ip = await invoke<string>("winutils_get_local_ip");
      if (signal.aborted) {
        return [];
      }
      results.push({
        id: "winutils:local-ip",
        moduleId: "windows-utilities",
        title: `Local IP: ${ip}`,
        subtitle: "Press Enter to copy local IPv4 address",
        accessory: "Network",
        score: 750,
        icon: <Globe className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />,
        actions: [
          {
            id: "copy-ip",
            title: "Copy IP Address",
            shortcut: "↵",
            perform: async () => {
              await navigator.clipboard?.writeText(ip);
              await hideLauncherWindow();
            },
          },
        ],
      });
    }

    // 3. Process Killer: "kill <name>" / "убить <name>" / "процесс <name>"
    if (cfg.processKiller && isTauriRuntime()) {
      const procFilter = extractProcessFilter(trimmed);
      if (procFilter !== null) {
        const procs = await invoke<ProcessSummary[]>("winutils_list_processes", {
          query: procFilter,
        });
        if (signal.aborted) {
          return [];
        }
        for (const proc of procs) {
          results.push({
            id: `winutils:kill:${proc.name}`,
            moduleId: "windows-utilities",
            title: `Kill ${proc.name}`,
            subtitle: `${proc.count} ${proc.count === 1 ? "instance" : "instances"} · ${formatMemory(proc.memoryKb)} RAM`,
            accessory: "Process",
            score: 820,
            icon: <Skull className="w-4 h-4 text-rose-400" strokeWidth={1.75} />,
            actions: [
              {
                id: "kill-proc",
                title: `Force Kill ${proc.name}`,
                shortcut: "↵",
                perform: async () => {
                  await invoke("winutils_kill_process", { name: proc.name });
                  await hideLauncherWindow();
                },
              },
            ],
          });
        }
      }
    }

    // 4. Windows CMD / Run execution (explicit "> cmd", known commands, or fallback)
    if (cfg.cmdRunner) {
      const cmdMatch = analyzeCmdQuery(trimmed);
      if (cmdMatch) {
        const confirmMessage = cmdMatch.dangerous
          ? `Run potentially destructive command "${cmdMatch.command}"?`
          : undefined;

        const runCmd = async (mode: CmdExecutionMode) => {
          if (isTauriRuntime()) {
            await invoke("winutils_run_cmd", {
              command: cmdMatch.command,
              mode,
            });
          }
          await hideLauncherWindow();
        };

        const actions: ModuleAction[] =
          cmdMatch.defaultMode === "shell"
            ? [
                {
                  id: "cmd-shell",
                  title: "Run Windows Command / Path",
                  shortcut: "↵",
                  confirmMessage,
                  perform: () => runCmd("shell"),
                },
                {
                  id: "cmd-terminal",
                  title: "Run in CMD (keep open)",
                  confirmMessage,
                  perform: () => runCmd("terminal"),
                },
                {
                  id: "cmd-silent",
                  title: "Run Silently (background)",
                  confirmMessage,
                  perform: () => runCmd("silent"),
                },
              ]
            : [
                {
                  id: "cmd-terminal",
                  title: "Run in Command Prompt",
                  shortcut: "↵",
                  confirmMessage,
                  perform: () => runCmd("terminal"),
                },
                {
                  id: "cmd-silent",
                  title: "Run Silently (background)",
                  confirmMessage,
                  perform: () => runCmd("silent"),
                },
              ];

        actions.push(
          {
            id: "cmd-admin",
            title: "Run as Administrator (UAC)",
            confirmMessage,
            perform: () => runCmd("admin"),
          },
          {
            id: "cmd-copy",
            title: "Copy Command",
            perform: async () => {
              await navigator.clipboard?.writeText(cmdMatch.command);
            },
          },
        );

        results.push({
          id: "winutils:cmd",
          moduleId: "windows-utilities",
          title: cmdMatch.command,
          subtitle:
            cmdMatch.defaultMode === "shell"
              ? "Run Windows command or open path directly"
              : "Execute in Command Prompt (keeps window open)",
          accessory: cmdMatch.defaultMode === "shell" ? "Windows Run" : "CMD",
          score: cmdMatch.score,
          icon: <Terminal className="w-4 h-4 text-emerald-300" strokeWidth={1.75} />,
          actions,
        });
      }
    }

    return results;
  },
};
