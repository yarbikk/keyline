import {
  ArrowLeftRight,
  Calculator,
  Clock,
  KeyRound,
  Timer,
  Type,
  Wrench,
} from "lucide-react";
import type { ReactNode } from "react";
import type {
  CastModule,
  ModuleAction,
  ModuleResultItem,
} from "../../core/contracts/module";
import { hideLauncherWindow } from "../../core/ipc/coreApi";
import { matchesAnyVariant } from "../../core/utils/keyboardLayout";
import { UtilitiesSettingsPanel } from "./UtilitiesSettings";
import {
  convertLayoutAuto,
  evaluateCalculator,
  evaluateColor,
  evaluateConversion,
  fromBase64Utf8,
  generateLorem,
  generatePassword,
  toBase64Utf8,
  toCaseVariants,
} from "./evaluators";
import { utilitiesSettingsStore } from "./settingsStore";
import {
  cancelTimer,
  formatRemaining,
  listActiveTimers,
  parseTimerCommand,
  startTimer,
} from "./timers";

async function copyText(text: string, closeAfter: boolean): Promise<void> {
  try {
    await navigator.clipboard?.writeText(text);
  } catch {
    // Ignore clipboard failure
  }
  if (closeAfter) {
    await hideLauncherWindow();
  }
}

function makeCopyActions(
  value: string,
  primaryTitle = "Copy Result",
): ModuleAction[] {
  return [
    {
      id: "copy-close",
      title: primaryTitle,
      shortcut: "↵",
      perform: () => copyText(value, true),
    },
    {
      id: "copy-keep",
      title: "Copy Without Closing",
      perform: () => copyText(value, false),
    },
  ];
}

function makeResult(
  id: string,
  title: string,
  subtitle: string,
  accessory: string,
  icon: ReactNode,
  actions: ModuleAction[],
): ModuleResultItem {
  return {
    id,
    moduleId: "utilities",
    title,
    subtitle,
    accessory,
    icon,
    actions,
  };
}

export const utilitiesModule: CastModule = {
  id: "utilities",
  name: "Utilities",
  version: "0.1.0",
  description:
    "Calculator, unit converter, colors, UUID/password, Base64, timers",
  icon: <Wrench className="w-4 h-4 text-amber-300" strokeWidth={1.75} />,
  renderSettings: () => <UtilitiesSettingsPanel />,
  search(ctx) {
    const raw = ctx.query;
    const trimmed = raw.trim();
    if (!trimmed) {
      return [];
    }

    const cfg = utilitiesSettingsStore.get();
    const results: ModuleResultItem[] = [];
    const lower = trimmed.toLowerCase();

    // 1. Calculator
    if (cfg.calculator) {
      const calc = evaluateCalculator(trimmed);
      if (calc) {
        results.push(
          makeResult(
            "util:calc",
            calc.result,
            `= ${calc.expression}`,
            "Calculator",
            <Calculator className="w-4 h-4 text-emerald-300" strokeWidth={1.75} />,
            makeCopyActions(calc.result),
          ),
        );
      }
    }

    // 2. Unit & Radix Converter
    if (cfg.converter) {
      const conv = evaluateConversion(trimmed);
      if (conv) {
        results.push(
          makeResult(
            "util:conv",
            conv.title,
            conv.subtitle,
            "Converter",
            <ArrowLeftRight className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
            makeCopyActions(conv.copyValue),
          ),
        );
      }
    }

    // 3. Colors
    if (cfg.colorTools) {
      const color = evaluateColor(trimmed);
      if (color) {
        results.push(
          makeResult(
            "util:color",
            color.hex.toUpperCase(),
            `${color.rgb} · ${color.hsl}`,
            "Color",
            <span
              className="w-4 h-4 rounded border border-white/25 shrink-0"
              style={{ backgroundColor: color.hex }}
            />,
            [
              {
                id: "copy-hex",
                title: `Copy ${color.hex}`,
                shortcut: "↵",
                perform: () => copyText(color.hex, true),
              },
              {
                id: "copy-rgb",
                title: `Copy ${color.rgb}`,
                perform: () => copyText(color.rgb, true),
              },
              {
                id: "copy-hsl",
                title: `Copy ${color.hsl}`,
                perform: () => copyText(color.hsl, true),
              },
            ],
          ),
        );
      }
    }

    // 4. Time & Unix Timestamp
    if (cfg.timeTools) {
      if (matchesAnyVariant("now time время дата", trimmed)) {
        const now = new Date();
        const localStr = now.toLocaleString();
        const isoStr = now.toISOString();
        const unixSec = Math.floor(now.getTime() / 1000).toString();
        results.push(
          makeResult(
            "util:time-now",
            localStr,
            `UTC ${isoStr} · Unix ${unixSec}`,
            "Time",
            <Clock className="w-4 h-4 text-indigo-300" strokeWidth={1.75} />,
            [
              {
                id: "copy-local",
                title: "Copy Local Time",
                shortcut: "↵",
                perform: () => copyText(localStr, true),
              },
              {
                id: "copy-iso",
                title: "Copy ISO UTC",
                perform: () => copyText(isoStr, true),
              },
              {
                id: "copy-unix",
                title: `Copy Unix (${unixSec})`,
                perform: () => copyText(unixSec, true),
              },
            ],
          ),
        );
      }

      if (matchesAnyVariant("utc iso", trimmed)) {
        const iso = new Date().toISOString();
        results.push(
          makeResult(
            "util:time-utc",
            iso,
            "Current UTC ISO-8601 timestamp",
            "UTC",
            <Clock className="w-4 h-4 text-indigo-300" strokeWidth={1.75} />,
            makeCopyActions(iso, "Copy UTC"),
          ),
        );
      }

      const unixArg = lower.match(/^(?:unix|ts)\s+(\d{10,13})$/);
      if (unixArg) {
        const rawTs = Number(unixArg[1]);
        const ms = unixArg[1].length === 10 ? rawTs * 1000 : rawTs;
        const d = new Date(ms);
        if (!Number.isNaN(d.getTime())) {
          const formatted = d.toLocaleString();
          results.push(
            makeResult(
              "util:unix-decode",
              formatted,
              d.toISOString(),
              "Timestamp",
              <Clock className="w-4 h-4 text-indigo-300" strokeWidth={1.75} />,
              makeCopyActions(formatted, "Copy Date"),
            ),
          );
        }
      } else if (matchesAnyVariant("unix timestamp таймстамп", trimmed)) {
        const unixSec = Math.floor(Date.now() / 1000).toString();
        results.push(
          makeResult(
            "util:unix-now",
            unixSec,
            "Current Unix timestamp (seconds)",
            "Unix",
            <Clock className="w-4 h-4 text-indigo-300" strokeWidth={1.75} />,
            makeCopyActions(unixSec, "Copy Unix"),
          ),
        );
      }
    }

    // 5. Generators
    if (cfg.generators) {
      if (matchesAnyVariant("uuid guid", trimmed)) {
        const preview = crypto.randomUUID();
        results.push(
          makeResult(
            "util:uuid",
            "Generate UUID v4",
            `Preview: ${preview}`,
            "Generator",
            <KeyRound className="w-4 h-4 text-violet-300" strokeWidth={1.75} />,
            [
              {
                id: "gen-uuid",
                title: "Generate & Copy UUID",
                shortcut: "↵",
                perform: () => copyText(crypto.randomUUID(), true),
              },
            ],
          ),
        );
      }

      const passMatch = lower.match(/^(?:pass|password|пароль)(?:\s+(\d+))?$/);
      if (passMatch || matchesAnyVariant("pass password пароль", trimmed)) {
        const len = passMatch?.[1] ? Number(passMatch[1]) : 16;
        const safeLen = Math.max(6, Math.min(128, Number.isFinite(len) ? len : 16));
        results.push(
          makeResult(
            "util:pass",
            `Generate Password (${safeLen} chars)`,
            "Cryptographically random password",
            "Generator",
            <KeyRound className="w-4 h-4 text-violet-300" strokeWidth={1.75} />,
            [
              {
                id: "gen-pass",
                title: "Generate & Copy Password",
                shortcut: "↵",
                perform: () => copyText(generatePassword(safeLen), true),
              },
            ],
          ),
        );
      }

      const loremMatch = lower.match(/^lorem(?:\s+(\d+))?$/);
      if (loremMatch) {
        const count = loremMatch[1] ? Number(loremMatch[1]) : 2;
        const text = generateLorem(count);
        results.push(
          makeResult(
            "util:lorem",
            `Generate Lorem Ipsum (${Math.max(1, Math.min(10, count))} sent.)`,
            text,
            "Generator",
            <Type className="w-4 h-4 text-violet-300" strokeWidth={1.75} />,
            makeCopyActions(text, "Copy Lorem"),
          ),
        );
      }
    }

    // 6. Text Transforms
    if (cfg.textTools) {
      const b64Enc = trimmed.match(/^b64\s+(.+)$/i);
      if (b64Enc) {
        const encoded = toBase64Utf8(b64Enc[1]);
        results.push(
          makeResult(
            "util:b64",
            encoded,
            `Base64 encode (${b64Enc[1].length} chars)`,
            "Base64",
            <Type className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />,
            makeCopyActions(encoded, "Copy Base64"),
          ),
        );
      }

      const b64Dec = trimmed.match(/^unb64\s+(.+)$/i);
      if (b64Dec) {
        const decoded = fromBase64Utf8(b64Dec[1]);
        if (decoded !== null) {
          results.push(
            makeResult(
              "util:unb64",
              decoded,
              "Base64 decoded UTF-8 text",
              "Base64",
              <Type className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />,
              makeCopyActions(decoded, "Copy Decoded"),
            ),
          );
        }
      }

      const urlEnc = trimmed.match(/^url\s+(.+)$/i);
      if (urlEnc) {
        const encoded = encodeURIComponent(urlEnc[1]);
        results.push(
          makeResult(
            "util:url",
            encoded,
            "URL encoded string",
            "URL",
            <Type className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />,
            makeCopyActions(encoded),
          ),
        );
      }

      const urlDec = trimmed.match(/^unurl\s+(.+)$/i);
      if (urlDec) {
        try {
          const decoded = decodeURIComponent(urlDec[1]);
          results.push(
            makeResult(
              "util:unurl",
              decoded,
              "URL decoded string",
              "URL",
              <Type className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />,
              makeCopyActions(decoded),
            ),
          );
        } catch {
          // Ignore malformed URI sequence
        }
      }

      const caseMatch = trimmed.match(/^case\s+(.+)$/i);
      if (caseMatch) {
        const c = toCaseVariants(caseMatch[1]);
        results.push(
          makeResult(
            "util:case",
            c.camel,
            `snake: ${c.snake} · kebab: ${c.kebab}`,
            "Case",
            <Type className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />,
            [
              {
                id: "case-camel",
                title: `Copy ${c.camel}`,
                shortcut: "↵",
                perform: () => copyText(c.camel, true),
              },
              {
                id: "case-snake",
                title: `Copy ${c.snake}`,
                perform: () => copyText(c.snake, true),
              },
              {
                id: "case-kebab",
                title: `Copy ${c.kebab}`,
                perform: () => copyText(c.kebab, true),
              },
              {
                id: "case-upper",
                title: `Copy ${c.upper}`,
                perform: () => copyText(c.upper, true),
              },
            ],
          ),
        );
      }

      const fixMatch = trimmed.match(/^(?:fix|раскладка)\s+(.+)$/i);
      if (fixMatch) {
        const converted = convertLayoutAuto(fixMatch[1]);
        results.push(
          makeResult(
            "util:layout-fix",
            converted,
            `Converted layout from "${fixMatch[1]}"`,
            "Layout",
            <Type className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />,
            makeCopyActions(converted),
          ),
        );
      }
    }

    // 7. Quick Timers
    if (cfg.quickTimers) {
      const parsedTimer = parseTimerCommand(trimmed);
      if (parsedTimer) {
        results.push(
          makeResult(
            "util:timer-start",
            `Start ${parsedTimer.humanDuration} timer`,
            parsedTimer.label,
            "Timer",
            <Timer className="w-4 h-4 text-rose-300" strokeWidth={1.75} />,
            [
              {
                id: "start-timer",
                title: "Start Timer",
                shortcut: "↵",
                perform: async () => {
                  startTimer(parsedTimer.durationMs, parsedTimer.label);
                  await hideLauncherWindow();
                },
              },
            ],
          ),
        );
      } else if (matchesAnyVariant("timer таймер", trimmed)) {
        const active = listActiveTimers();
        const now = Date.now();
        for (const t of active) {
          results.push(
            makeResult(
              `util:timer-${t.id}`,
              `${t.label} — ${formatRemaining(t.endsAt - now)} left`,
              "Active background timer",
              "Timer",
              <Timer className="w-4 h-4 text-rose-300" strokeWidth={1.75} />,
              [
                {
                  id: "cancel-timer",
                  title: "Cancel Timer",
                  shortcut: "↵",
                  perform: () => {
                    cancelTimer(t.id);
                  },
                },
              ],
            ),
          );
        }
      }
    }

    return results;
  },
};
