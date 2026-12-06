import {
  DEFAULT_UTILITIES_SETTINGS,
  useUtilitiesSettings,
  utilitiesSettingsStore,
  type UtilitiesSettings,
} from "./settingsStore";

interface UtilityToggleItem {
  key: keyof UtilitiesSettings;
  title: string;
  examples: string;
}

const ITEMS: UtilityToggleItem[] = [
  {
    key: "calculator",
    title: "Calculator & Percentages",
    examples: "250*1.15 · 20% of 1500 · 1500 + 15% · sqrt(144)",
  },
  {
    key: "converter",
    title: "Unit & Radix Converter",
    examples: "100 gb to mb · 70 kg in lb · 100 c to f · 0xff · 255 to hex",
  },
  {
    key: "timeTools",
    title: "Time & Unix Timestamp",
    examples: "now · utc · unix · unix 1733400000",
  },
  {
    key: "colorTools",
    title: "Color Preview & Converter",
    examples: "#ff5500 · #0af · rgb(255, 85, 0)",
  },
  {
    key: "generators",
    title: "Generators (UUID, Password, Lorem)",
    examples: "uuid · pass · pass 24 · lorem 3",
  },
  {
    key: "textTools",
    title: "Text & Layout Transforms",
    examples: "b64 hello · unb64 ... · url ... · case myVar · fix ghbdtn",
  },
  {
    key: "quickTimers",
    title: "Quick Timers",
    examples: "timer 10m tea · таймер 5м · timer (list active)",
  },
];

export function UtilitiesSettingsPanel() {
  const settings = useUtilitiesSettings();

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <p className="text-[11.5px] text-white/45">
          Enable or disable individual instant utilities
        </p>
        <button
          type="button"
          onClick={() => utilitiesSettingsStore.update(DEFAULT_UTILITIES_SETTINGS)}
          className="text-[11px] text-white/50 hover:text-white/85 transition-colors"
        >
          Enable All
        </button>
      </div>

      <div className="space-y-1.5">
        {ITEMS.map((item) => {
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
                  utilitiesSettingsStore.update({ [item.key]: !enabled })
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
