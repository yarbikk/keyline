import { LayoutTemplate, Palette } from "lucide-react";
import type { CastModule, ModuleResultItem } from "../../core/contracts/module";
import { getQueryVariants } from "../../core/utils/keyboardLayout";
import { ThemeCustomizer } from "./ThemeCustomizer";

const CUSTOMIZER_KEYWORDS = [
  "customize",
  "theme",
  "layout",
  "style",
  "color",
  "stroke",
  "radius",
  "opacity",
  "appearance",
  "внешний",
  "вид",
  "настрой",
  "тема",
  "стиль",
  "оформлен",
];

export const raycastLayoutModule: CastModule = {
  id: "raycast-layout",
  name: "Appearance",
  version: "0.1.0",
  description:
    "Customizable launcher appearance (colors, strokes, radii, opacity)",
  providesLayout: "raycast",
  icon: (
    <LayoutTemplate className="w-4 h-4 text-rose-300/90" strokeWidth={1.75} />
  ),
  renderSettings: () => <ThemeCustomizer />,
  search({ query }): ModuleResultItem[] {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      return [];
    }

    const variants = getQueryVariants(trimmed);
    const matches = variants.some((v) =>
      CUSTOMIZER_KEYWORDS.some((kw) => kw.includes(v) || v.includes(kw)),
    );
    if (!matches) {
      return [];
    }

    return [
      {
        id: "raycast-layout:customize",
        moduleId: "raycast-layout",
        title: "Customize Appearance",
        subtitle: "Colors, strokes, corner radii & opacity",
        accessory: "Theme",
        score: 780,
        icon: (
          <Palette className="w-4 h-4 text-rose-300/90" strokeWidth={1.75} />
        ),
        actions: [
          {
            id: "open-customizer",
            title: "Customize",
            shortcut: "Ctrl+,",
            perform: () => {
              window.dispatchEvent(
                new CustomEvent("cast:open-raycast-customizer"),
              );
            },
          },
        ],
      },
    ];
  },
};
