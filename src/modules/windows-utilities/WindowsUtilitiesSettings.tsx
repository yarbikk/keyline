import {
  DEFAULT_WINDOWS_UTILITIES_SETTINGS,
  useWindowsUtilitiesSettings,
  windowsUtilitiesSettingsStore,
  type WindowsUtilitiesSettings,
} from "./settingsStore";

interface CategoryToggle {
  key: keyof WindowsUtilitiesSettings;
  title: string;
  examples: string;
}

const CATEGORIES: CategoryToggle[] = [
  {
    key: "systemTools",
    title: "Windows System Tools",
    examples:
      "Task Manager, Device Manager, Services, Regedit, Env Vars, Network, Snip",
  },
  {
    key: "powerActions",
    title: "Power & Session Controls",
    examples: "Lock, Sleep, Restart Explorer, Restart PC, Shutdown",
  },
  {
    key: "quickFolders",
    title: "Quick Folders & Network Actions",
    examples: "Empty Recycle Bin, Flush DNS, Local IP, AppData, Temp, Startup, hosts",
  },
  {
    key: "processKiller",
    title: "Process Killer",
    examples: "kill chrome · kill steam · убить код · процесс",
  },
  {
    key: "cmdRunner",
    title: "Windows CMD / Run Fallback",
    examples: "> ipconfig /all · ping 1.1.1.1 · dxdiag · %APPDATA%",
  },
];

export function WindowsUtilitiesSettingsPanel() {
  const settings = useWindowsUtilitiesSettings();

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <p className="text-[11.5px] text-white/45">
          Enable or disable Windows utility groups
        </p>
        <button
          type="button"
          onClick={() =>
            windowsUtilitiesSettingsStore.update(
              DEFAULT_WINDOWS_UTILITIES_SETTINGS,
            )
          }
          className="text-[11px] text-white/50 hover:text-white/85 transition-colors"
        >
          Enable All
        </button>
      </div>

      <div className="space-y-1.5">
        {CATEGORIES.map((item) => {
          const enabled = settings[item.key];
          return (
            <div
              key={item.key}
              className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-white/85">
                  {item.title}
                </p>
                <p className="text-[11px] font-mono text-white/40 truncate mt-0.5">
                  {item.examples}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() =>
                  windowsUtilitiesSettingsStore.update({
                    [item.key]: !enabled,
                  })
                }
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                  enabled
                    ? "bg-emerald-500/80 border-emerald-400/50"
                    : "bg-white/[0.08] border-white/[0.12]"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                    enabled ? "translate-x-[18px]" : "translate-x-[3px]"
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
