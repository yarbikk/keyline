import { Settings2 } from "lucide-react";
import type { CastModule } from "../../core/contracts/module";
import { matchesAnyVariant } from "../../core/utils/keyboardLayout";
import { GeneralSettings } from "./GeneralSettings";

const SEARCH_TEXT =
  "general settings hotkey shortcut bind win windows autostart startup window blur top position config настройки общие хоткей бинд вин клавиша окно автозапуск конфиг";

export const generalSettingsModule: CastModule = {
  id: "general-settings",
  name: "General Settings",
  version: "0.1.0",
  description: "Global hotkey, window, autostart & config",
  icon: <Settings2 className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
  renderSettings: () => <GeneralSettings />,
  search(ctx) {
    if (!ctx.query.trim()) {
      return [];
    }
    if (!matchesAnyVariant(SEARCH_TEXT, ctx.query)) {
      return [];
    }

    return [
      {
        id: "general-settings:open",
        moduleId: "general-settings",
        title: "General Settings",
        subtitle: "Hotkey, window size, behavior & autostart",
        accessory: "Settings",
        icon: <Settings2 className="w-4 h-4 text-sky-300" strokeWidth={1.75} />,
        actions: [
          {
            id: "open-settings",
            title: "Open General Settings",
            shortcut: "↵",
            perform: () => {
              window.dispatchEvent(
                new CustomEvent("cast:open-module-settings", {
                  detail: { moduleId: "general-settings" },
                }),
              );
            },
          },
        ],
      },
    ];
  },
};
