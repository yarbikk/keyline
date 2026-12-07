import { useState } from "react";
import {
  AppWindow,
  BookOpen,
  Compass,
  Gamepad2,
  Globe,
  Keyboard,
  Layers,
  MonitorCog,
  Palette,
  Settings2,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  raycastThemeStore,
  useRaycastTheme,
} from "../../modules/appearance/themeStore";

type GuideTab = "overview" | "modules" | "commands" | "tips";

interface WelcomeGuideProps {
  globalHotkey?: string;
  modulesShortcut?: string;
  actionsShortcut?: string;
  onTryQuery: (query: string) => void;
  onOpenModules: () => void;
  onOpenAppearance: () => void;
}

const GUIDE_MODULES = [
  {
    name: "Applications",
    desc: "Поиск программ Windows (.lnk, .exe, Store) с реальными иконками, кросс-раскладкой и транслитом.",
    icon: <AppWindow className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
  },
  {
    name: "Steam Games",
    desc: "Автопоиск установленных игр Steam, запуск, открытие библиотеки, папки или страницы магазина.",
    icon: <Gamepad2 className="w-4 h-4 text-indigo-300" strokeWidth={1.75} />,
  },
  {
    name: "Web Search & Quicklinks",
    desc: "Прямые адреса без префиксов (github.com), быстрый поиск (g, yt, gh, tr, wiki) и свои закладки.",
    icon: <Globe className="w-4 h-4 text-emerald-300" strokeWidth={1.75} />,
  },
  {
    name: "Utilities",
    desc: "Калькулятор, конвертер единиц, цвета, время/Unix, UUID/пароли, Base64/URL/case и таймеры.",
    icon: <Wrench className="w-4 h-4 text-amber-300" strokeWidth={1.75} />,
  },
  {
    name: "Windows Utilities",
    desc: "Task Manager, Device Manager, Services, Regedit, питание (с подтверждением), корзина, DNS, IP и kill.",
    icon: <MonitorCog className="w-4 h-4 text-cyan-300" strokeWidth={1.75} />,
  },
  {
    name: "Appearance & Settings",
    desc: "Полная кастомизация темы (цвета, радиусы, обводки) и настройки хоткеев/окна без пересборки.",
    icon: <Palette className="w-4 h-4 text-rose-300" strokeWidth={1.75} />,
  },
];

const EXAMPLE_GROUPS = [
  {
    label: "Web & Links",
    examples: [
      { q: "github.com", hint: "открыть адрес" },
      { q: "g tauri rust", hint: "Google" },
      { q: "yt lofi", hint: "YouTube" },
      { q: "tr hello world", hint: "переводчик" },
    ],
  },
  {
    label: "Utilities",
    examples: [
      { q: "250 * 1.15", hint: "калькулятор" },
      { q: "100 gb to mb", hint: "единицы" },
      { q: "#3b82f6", hint: "цвет" },
      { q: "pass 20", hint: "пароль" },
      { q: "timer 5m tea", hint: "таймер" },
    ],
  },
  {
    label: "Windows & Apps",
    examples: [
      { q: "дота", hint: "транслит → Dota" },
      { q: "ыеуфь", hint: "раскладка → Steam" },
      { q: "taskmgr", hint: "диспетчер" },
      { q: "kill chrome", hint: "процессы" },
      { q: "ip", hint: "локальный IP" },
    ],
  },
];

export function WelcomeGuide({
  globalHotkey = "Alt+Space",
  modulesShortcut = "Ctrl+M",
  actionsShortcut = "Ctrl+K",
  onTryQuery,
  onOpenModules,
  onOpenAppearance,
}: WelcomeGuideProps) {
  const [tab, setTab] = useState<GuideTab>("overview");
  const theme = useRaycastTheme();

  const tabs: { id: GuideTab; label: string; icon: typeof Compass }[] = [
    { id: "overview", label: "Основы", icon: Keyboard },
    { id: "modules", label: "Модули", icon: Layers },
    { id: "commands", label: "Примеры", icon: Sparkles },
    { id: "tips", label: "Настройка", icon: Settings2 },
  ];

  const shortcuts = [
    { keys: [globalHotkey || "Alt+Space"], label: "Открыть / скрыть Keyline" },
    { keys: ["↑", "↓", "↵"], label: "Навигация и запуск выбранного пункта" },
    { keys: actionsShortcut.split("+"), label: "Дополнительные действия (Actions)" },
    { keys: ["Ctrl", "P"], label: "Закрепить / открепить в Favorites" },
    { keys: ["Alt", "↑↓"], label: "Менять порядок элементов в Favorites" },
    { keys: modulesShortcut.split("+"), label: "Модули и их настройки (⚙)" },
    { keys: ["Ctrl", ","], label: "Быстрая настройка внешнего вида" },
    { keys: ["Esc"], label: "Сбросить ввод / закрыть окно" },
  ];

  return (
    <main className="flex-1 overflow-y-auto cast-scroll px-3.5 py-2.5 space-y-3">
      {/* Sub-navigation */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-black/25 border border-white/[0.07]">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11.5px] font-medium transition-colors ${
                active
                  ? "bg-white/[0.12] text-white"
                  : "text-white/55 hover:text-white/85 hover:bg-white/[0.04]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "overview" && (
        <div className="space-y-2.5">
          <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-1.5">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-white/90">
              <BookOpen className="w-3.5 h-3.5 text-sky-300" />
              <span>Быстрый старт в Keyline</span>
            </div>
            <p className="text-[11.5px] text-white/60 leading-relaxed">
              Печатай запрос на любой раскладке: <code className="text-white/85">ыеуфь</code> найдёт{" "}
              <strong className="text-white/85 font-medium">Steam</strong>,{" "}
              <code className="text-white/85">дота</code> —{" "}
              <strong className="text-white/85 font-medium">Dota 2</strong>, а{" "}
              <code className="text-white/85">github.com</code> откроется в браузере без префиксов.
            </p>
          </div>

          <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] divide-y divide-white/[0.06]">
            {shortcuts.map((row) => (
              <div
                key={row.label}
                className="px-3 py-1.5 flex items-center justify-between gap-3"
              >
                <span className="text-[12px] text-white/75">{row.label}</span>
                <div className="flex items-center gap-1 shrink-0">
                  {row.keys.map((k) => (
                    <kbd
                      key={k}
                      className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/[0.12] font-mono text-[10.5px] text-white/90"
                    >
                      {k}
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "modules" && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            {GUIDE_MODULES.map((mod) => (
              <div
                key={mod.name}
                className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-1"
              >
                <div className="flex items-center gap-2">
                  {mod.icon}
                  <span className="text-[12px] font-semibold text-white/90 truncate">
                    {mod.name}
                  </span>
                </div>
                <p className="text-[11px] text-white/50 leading-snug">
                  {mod.desc}
                </p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onOpenAppearance}
              className="px-3 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-[11.5px] text-white/80 hover:text-white transition-colors"
            >
              Настроить тему
            </button>
            <button
              type="button"
              onClick={onOpenModules}
              className="px-3 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[11.5px] font-medium text-emerald-200 transition-colors"
            >
              Открыть модули ({modulesShortcut})
            </button>
          </div>
        </div>
      )}

      {tab === "commands" && (
        <div className="space-y-2.5">
          <p className="text-[11.5px] text-white/50 px-0.5">
            Нажми на любой пример, чтобы сразу подставить его в поиск:
          </p>
          {EXAMPLE_GROUPS.map((group) => (
            <div
              key={group.label}
              className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-2"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40">
                {group.label}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {group.examples.map((ex) => (
                  <button
                    key={ex.q}
                    type="button"
                    onClick={() => onTryQuery(ex.q)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.09] transition-colors text-left"
                  >
                    <code className="text-[11.5px] font-mono text-white/90">
                      {ex.q}
                    </code>
                    <span className="text-[10.5px] text-white/45">
                      {ex.hint}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "tips" && (
        <div className="space-y-2">
          <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-white/85">
                Показывать баннер «New to Keyline»
              </p>
              <p className="text-[11px] text-white/45 mt-0.5">
                Даже если скрыть, путеводитель всегда откроется по запросу{" "}
                <code className="text-white/75">guide</code> или{" "}
                <code className="text-white/75">справка</code>
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={theme.showWelcomeBanner}
              onClick={() =>
                raycastThemeStore.update({
                  showWelcomeBanner: !theme.showWelcomeBanner,
                })
              }
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                theme.showWelcomeBanner
                  ? "bg-emerald-500/80 border-emerald-400/50"
                  : "bg-white/[0.08] border-white/[0.12]"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                  theme.showWelcomeBanner
                    ? "translate-x-[18px]"
                    : "translate-x-[3px]"
                }`}
              />
            </button>
          </div>

          <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-1">
            <p className="text-[12px] font-medium text-white/85">
              Советы по работе
            </p>
            <ul className="text-[11.5px] text-white/55 space-y-1 list-disc pl-4">
              <li>
                Недавно запущенные программы и игры автоматически появляются в{" "}
                <strong className="text-white/80 font-medium">Suggestions</strong>.
              </li>
              <li>
                Опасные действия (<code className="text-white/75">Shutdown</code>,{" "}
                <code className="text-white/75">Restart</code>,{" "}
                <code className="text-white/75">Empty Recycle Bin</code>) защищены
                двойным подтверждением.
              </li>
              <li>
                Все настройки модулей хранятся локально, а общий конфиг лежит в{" "}
                <code className="text-white/75">%APPDATA%\Cast\config.json</code>.
              </li>
            </ul>
          </div>
        </div>
      )}
    </main>
  );
}
