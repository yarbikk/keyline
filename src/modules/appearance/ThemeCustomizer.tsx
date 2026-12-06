import { useState } from "react";
import { Check, Copy, CornerDownLeft, Gamepad2, RotateCcw, Upload } from "lucide-react";
import {
  RAYCAST_THEME_PRESETS,
  hexToRgba,
  raycastThemeStore,
  useRaycastTheme,
  type RaycastThemeConfig,
} from "./themeStore";

type CustomizerTab = "surfaces" | "rows" | "typography" | "layout";

const TABS: { id: CustomizerTab; label: string }[] = [
  { id: "surfaces", label: "Surfaces & Borders" },
  { id: "rows", label: "Rows & Badges" },
  { id: "typography", label: "Typography" },
  { id: "layout", label: "Layout & Keycaps" },
];

interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

function ColorField({ label, value, onChange }: ColorFieldProps) {
  const safePickerHex = /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#ffffff";

  return (
    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
      <span className="text-[11.5px] text-white/75 truncate">{label}</span>
      <div className="flex items-center gap-1.5 shrink-0">
        <label className="relative w-5 h-5 rounded border border-white/20 overflow-hidden cursor-pointer shrink-0">
          <input
            type="color"
            value={safePickerHex}
            onChange={(e) => onChange(e.target.value)}
            className="absolute -inset-1 w-8 h-8 cursor-pointer opacity-0"
          />
          <span
            className="block w-full h-full"
            style={{ backgroundColor: safePickerHex }}
          />
        </label>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          spellCheck={false}
          className="w-[68px] px-1.5 py-0.5 rounded bg-black/30 border border-white/[0.08] text-[11px] font-mono text-white/85 outline-none focus:border-white/25"
        />
      </div>
    </div>
  );
}

interface RangeFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  formatValue?: (v: number) => string;
  onChange: (value: number) => void;
}

function RangeField({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "px",
  formatValue,
  onChange,
}: RangeFieldProps) {
  const display = formatValue ? formatValue(value) : `${value}${unit}`;

  return (
    <div className="flex flex-col gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="text-white/75 truncate">{label}</span>
        <span className="font-mono text-[11px] text-white/55 shrink-0">
          {display}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 accent-sky-400 cursor-pointer"
      />
    </div>
  );
}

interface ToggleFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleField({ label, checked, onChange }: ToggleFieldProps) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.05] transition-colors text-left"
    >
      <span className="text-[11.5px] text-white/80 truncate">{label}</span>
      <span
        className={`relative inline-flex h-4 w-7 items-center rounded-full border transition-colors shrink-0 ${
          checked
            ? "bg-emerald-500/80 border-emerald-400/50"
            : "bg-white/[0.08] border-white/[0.12]"
        }`}
      >
        <span
          className={`inline-block h-2.5 w-2.5 transform rounded-full bg-white transition-transform ${
            checked ? "translate-x-[14px]" : "translate-x-[2px]"
          }`}
        />
      </span>
    </button>
  );
}

export function ThemeCustomizer() {
  const theme = useRaycastTheme();
  const [activeTab, setActiveTab] = useState<CustomizerTab>("surfaces");
  const [copied, setCopied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState(false);

  const set = <K extends keyof RaycastThemeConfig>(
    key: K,
    value: RaycastThemeConfig[K],
  ) => {
    raycastThemeStore.update({ [key]: value } as Partial<RaycastThemeConfig>);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard?.writeText(raycastThemeStore.exportJson());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleImportSubmit = () => {
    const ok = raycastThemeStore.importJson(importText);
    if (ok) {
      setImportOpen(false);
      setImportText("");
      setImportError(false);
    } else {
      setImportError(true);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto cast-scroll px-3 py-2.5 space-y-2.5">
      {/* Live Mini Preview */}
      <div
        className="p-2 border transition-all"
        style={{
          borderRadius: `${Math.min(theme.windowRadius, 16)}px`,
          backgroundColor: hexToRgba(theme.windowBg, theme.windowOpacity),
          borderColor: hexToRgba(
            theme.windowBorderColor,
            theme.windowBorderOpacity,
          ),
          borderWidth: `${theme.windowBorderWidth}px`,
        }}
      >
        <div
          className="flex items-center justify-between px-2.5"
          style={{
            height: `${Math.min(theme.rowHeight, 44)}px`,
            borderRadius: `${theme.rowRadius}px`,
            backgroundColor: hexToRgba(
              theme.rowSelectedBg,
              theme.rowSelectedOpacity,
            ),
            borderStyle: "solid",
            borderWidth: `${theme.rowSelectedBorderWidth}px`,
            borderColor: hexToRgba(
              theme.rowSelectedBorderColor,
              theme.rowSelectedBorderOpacity,
            ),
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {theme.showIcons && (
              <div
                className="flex items-center justify-center bg-indigo-500/25 shrink-0"
                style={{
                  width: `${theme.iconSize}px`,
                  height: `${theme.iconSize}px`,
                  borderRadius: `${theme.iconRadius}px`,
                }}
              >
                <Gamepad2
                  className="text-indigo-300"
                  style={{
                    width: `${Math.round(theme.iconSize * 0.72)}px`,
                    height: `${Math.round(theme.iconSize * 0.72)}px`,
                  }}
                />
              </div>
            )}
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="font-semibold truncate"
                style={{
                  color: theme.textPrimary,
                  fontSize: `${theme.titleFontSize}px`,
                }}
              >
                Live Preview Row
              </span>
              {theme.showSubtitles && (
                <span
                  className="truncate"
                  style={{
                    color: theme.textSecondary,
                    fontSize: `${theme.subtitleFontSize}px`,
                  }}
                >
                  Appearance Theme
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="px-2 py-0.5 font-semibold leading-none"
              style={{
                backgroundColor: theme.badgeBg,
                color: theme.badgeText,
                borderRadius: `${theme.badgeRadius}px`,
                fontSize: "11px",
              }}
            >
              Badge
            </span>
            {theme.showAccessories && (
              <span
                style={{
                  color: theme.accessoryColor,
                  fontSize: `${theme.subtitleFontSize}px`,
                }}
              >
                Type
              </span>
            )}
            <span
              className="flex items-center justify-center w-6 h-[20px]"
              style={{
                backgroundColor: theme.kbdBg,
                borderStyle: "solid",
                borderWidth: `${theme.kbdBorderWidth}px`,
                borderColor: theme.kbdBorderColor,
                borderRadius: `${theme.kbdRadius}px`,
                color: theme.textPrimary,
              }}
            >
              <CornerDownLeft className="w-3 h-3" />
            </span>
          </div>
        </div>
      </div>

      {/* Presets & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {RAYCAST_THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => raycastThemeStore.applyPreset(preset.id)}
              className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[11px] font-medium text-white/80 hover:text-white transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void handleCopyJson()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] text-[11px] text-white/75 hover:text-white transition-colors"
          >
            {copied ? (
              <Check className="w-3 h-3 text-emerald-400" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
            <span>{copied ? "Copied" : "Copy JSON"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setImportOpen((prev) => !prev);
              setImportError(false);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] text-[11px] text-white/75 hover:text-white transition-colors"
          >
            <Upload className="w-3 h-3" />
            <span>Import</span>
          </button>

          <button
            type="button"
            onClick={() => raycastThemeStore.reset()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.05] hover:bg-rose-500/20 border border-white/[0.08] hover:border-rose-400/30 text-[11px] text-white/75 hover:text-rose-200 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {importOpen && (
        <div className="flex items-center gap-2 p-2 rounded-lg bg-black/30 border border-white/[0.1]">
          <input
            type="text"
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value);
              setImportError(false);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") {
                handleImportSubmit();
              } else if (e.key === "Escape") {
                setImportOpen(false);
              }
            }}
            placeholder="Paste exported JSON theme config and press Enter..."
            className={`flex-1 bg-transparent text-[11.5px] font-mono text-white/90 placeholder:text-white/35 outline-none ${
              importError ? "text-rose-300" : ""
            }`}
          />
          <button
            type="button"
            onClick={handleImportSubmit}
            className="px-2.5 py-1 rounded bg-white/[0.1] hover:bg-white/[0.16] text-[11px] font-medium text-white"
          >
            Apply
          </button>
        </div>
      )}

      {/* Category Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-black/25 border border-white/[0.07]">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-1 px-2 rounded-md text-[11.5px] font-medium transition-colors ${
                isActive
                  ? "bg-white/[0.12] text-white"
                  : "text-white/55 hover:text-white/85"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Controls */}
      {activeTab === "surfaces" && (
        <div className="grid grid-cols-2 gap-2 pb-1">
          <ColorField
            label="Window Background"
            value={theme.windowBg}
            onChange={(v) => set("windowBg", v)}
          />
          <RangeField
            label="Window Opacity"
            value={theme.windowOpacity}
            min={0.25}
            max={1}
            step={0.01}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => set("windowOpacity", v)}
          />
          <RangeField
            label="Window Corner Radius"
            value={theme.windowRadius}
            min={0}
            max={28}
            onChange={(v) => set("windowRadius", v)}
          />
          <RangeField
            label="Window Stroke Width"
            value={theme.windowBorderWidth}
            min={0}
            max={4}
            onChange={(v) => set("windowBorderWidth", v)}
          />
          <ColorField
            label="Window Stroke Color"
            value={theme.windowBorderColor}
            onChange={(v) => set("windowBorderColor", v)}
          />
          <RangeField
            label="Window Stroke Opacity"
            value={theme.windowBorderOpacity}
            min={0}
            max={1}
            step={0.01}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => set("windowBorderOpacity", v)}
          />
          <ColorField
            label="Footer Background"
            value={theme.footerBg}
            onChange={(v) => set("footerBg", v)}
          />
          <RangeField
            label="Footer Opacity"
            value={theme.footerOpacity}
            min={0}
            max={1}
            step={0.01}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => set("footerOpacity", v)}
          />
          <ColorField
            label="Divider Color"
            value={theme.dividerColor}
            onChange={(v) => set("dividerColor", v)}
          />
          <RangeField
            label="Divider Opacity"
            value={theme.dividerOpacity}
            min={0}
            max={1}
            step={0.01}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => set("dividerOpacity", v)}
          />
          <RangeField
            label="Divider Thickness"
            value={theme.dividerWidth}
            min={0}
            max={3}
            onChange={(v) => set("dividerWidth", v)}
          />
        </div>
      )}

      {activeTab === "rows" && (
        <div className="grid grid-cols-2 gap-2 pb-1">
          <ColorField
            label="Selected Row BG"
            value={theme.rowSelectedBg}
            onChange={(v) => set("rowSelectedBg", v)}
          />
          <RangeField
            label="Selected Row Opacity"
            value={theme.rowSelectedOpacity}
            min={0.05}
            max={1}
            step={0.01}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => set("rowSelectedOpacity", v)}
          />
          <ColorField
            label="Selected Row Stroke"
            value={theme.rowSelectedBorderColor}
            onChange={(v) => set("rowSelectedBorderColor", v)}
          />
          <RangeField
            label="Row Stroke Opacity"
            value={theme.rowSelectedBorderOpacity}
            min={0}
            max={1}
            step={0.01}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => set("rowSelectedBorderOpacity", v)}
          />
          <RangeField
            label="Row Stroke Width"
            value={theme.rowSelectedBorderWidth}
            min={0}
            max={2}
            onChange={(v) => set("rowSelectedBorderWidth", v)}
          />
          <RangeField
            label="Row Corner Radius"
            value={theme.rowRadius}
            min={0}
            max={20}
            onChange={(v) => set("rowRadius", v)}
          />
          <RangeField
            label="Row Height"
            value={theme.rowHeight}
            min={30}
            max={52}
            onChange={(v) => set("rowHeight", v)}
          />
          <RangeField
            label="Row Gap"
            value={theme.rowGap}
            min={0}
            max={10}
            onChange={(v) => set("rowGap", v)}
          />
          <RangeField
            label="Icon Size"
            value={theme.iconSize}
            min={16}
            max={30}
            onChange={(v) => set("iconSize", v)}
          />
          <RangeField
            label="Icon Corner Radius"
            value={theme.iconRadius}
            min={0}
            max={14}
            onChange={(v) => set("iconRadius", v)}
          />
          <ColorField
            label="Badge Background"
            value={theme.badgeBg}
            onChange={(v) => set("badgeBg", v)}
          />
          <ColorField
            label="Badge Text Color"
            value={theme.badgeText}
            onChange={(v) => set("badgeText", v)}
          />
          <RangeField
            label="Badge Corner Radius"
            value={Math.min(theme.badgeRadius, 20)}
            min={0}
            max={20}
            formatValue={(v) => (v >= 18 ? "Pill" : `${v}px`)}
            onChange={(v) => set("badgeRadius", v >= 18 ? 999 : v)}
          />
        </div>
      )}

      {activeTab === "typography" && (
        <div className="grid grid-cols-2 gap-2 pb-1">
          <ColorField
            label="Primary Text"
            value={theme.textPrimary}
            onChange={(v) => set("textPrimary", v)}
          />
          <ColorField
            label="Secondary Text"
            value={theme.textSecondary}
            onChange={(v) => set("textSecondary", v)}
          />
          <ColorField
            label="Muted / Placeholder"
            value={theme.textMuted}
            onChange={(v) => set("textMuted", v)}
          />
          <ColorField
            label="Section Header Color"
            value={theme.sectionHeaderColor}
            onChange={(v) => set("sectionHeaderColor", v)}
          />
          <ColorField
            label="Type Label Color"
            value={theme.accessoryColor}
            onChange={(v) => set("accessoryColor", v)}
          />
          <RangeField
            label="Search Font Size"
            value={theme.searchFontSize}
            min={13}
            max={24}
            onChange={(v) => set("searchFontSize", v)}
          />
          <RangeField
            label="Row Title Size"
            value={theme.titleFontSize}
            min={11}
            max={18}
            onChange={(v) => set("titleFontSize", v)}
          />
          <RangeField
            label="Row Subtitle Size"
            value={theme.subtitleFontSize}
            min={10}
            max={16}
            step={0.5}
            onChange={(v) => set("subtitleFontSize", v)}
          />
          <RangeField
            label="Section Header Size"
            value={theme.sectionFontSize}
            min={10}
            max={15}
            onChange={(v) => set("sectionFontSize", v)}
          />
        </div>
      )}

      {activeTab === "layout" && (
        <div className="grid grid-cols-2 gap-2 pb-1">
          <RangeField
            label="Header Height"
            value={theme.headerHeight}
            min={44}
            max={72}
            onChange={(v) => set("headerHeight", v)}
          />
          <RangeField
            label="Footer Height"
            value={theme.footerHeight}
            min={32}
            max={56}
            onChange={(v) => set("footerHeight", v)}
          />
          <RangeField
            label="Body Horizontal Padding"
            value={theme.bodyPaddingX}
            min={4}
            max={20}
            onChange={(v) => set("bodyPaddingX", v)}
          />
          <RangeField
            label="Keycap Corner Radius"
            value={theme.kbdRadius}
            min={0}
            max={12}
            onChange={(v) => set("kbdRadius", v)}
          />
          <ColorField
            label="Keycap Background"
            value={theme.kbdBg}
            onChange={(v) => set("kbdBg", v)}
          />
          <ColorField
            label="Keycap Stroke Color"
            value={theme.kbdBorderColor}
            onChange={(v) => set("kbdBorderColor", v)}
          />
          <RangeField
            label="Keycap Stroke Width"
            value={theme.kbdBorderWidth}
            min={0}
            max={2}
            onChange={(v) => set("kbdBorderWidth", v)}
          />
          <ToggleField
            label="Show Welcome Banner"
            checked={theme.showWelcomeBanner}
            onChange={(v) => set("showWelcomeBanner", v)}
          />
          <ToggleField
            label="Show Row Icons"
            checked={theme.showIcons}
            onChange={(v) => set("showIcons", v)}
          />
          <ToggleField
            label="Show Inline Subtitles"
            checked={theme.showSubtitles}
            onChange={(v) => set("showSubtitles", v)}
          />
          <ToggleField
            label="Show Right Type Labels"
            checked={theme.showAccessories}
            onChange={(v) => set("showAccessories", v)}
          />
          <ToggleField
            label="Show Footer Bar"
            checked={theme.showFooter}
            onChange={(v) => set("showFooter", v)}
          />
        </div>
      )}
    </main>
  );
}
