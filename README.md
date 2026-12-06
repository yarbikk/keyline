# Keyline

Modular desktop launcher for Windows built with Tauri v2, Rust, React, and TypeScript.

## Features
- **Applications (`apps`)**: Start Menu, Desktop, UWP/Store apps with real Windows icon extraction and cross-language search (EN/RU keyboard layout + phonetic transliteration).
- **Steam Games (`steam`)**: Auto-discovers installed Steam libraries and games with icons and library/store/folder actions.
- **Utilities (`utilities`)**: Calculator & percentages, unit/radix converter, colors, time/Unix timestamps, UUID/password/Lorem generators, Base64/URL/case/layout transforms, and quick background timers.
- **Appearance (`raycast-layout`)**: Fully customizable launcher UI (colors, strokes, corner radii, opacity, presets, JSON import/export).
- **General Settings (`general-settings`)**: Runtime configuration for global hotkey, window geometry/placement, autostart, and live disk UI reloading.
- **Favorites & Recent History**: Pin items (`Ctrl+P`) and access recently launched apps/games right in Suggestions.

## Structure
- `src/core/` — Contracts, module registry, IPC layer, launcher shell, stores, and layout/shortcut utilities.
- `src/modules/` — Modular frontend features (`apps`, `steam`, `utilities`, `appearance`, `general-settings`).
- `src-tauri/src/core/` — Window management, DWM window effects, tray, hotkeys, runtime config, and live `castui` protocol loader.
- `src-tauri/src/modules/` — Native Rust modules (`apps`, `steam`).

## Development & Build
```bash
npm install
npm run build                    # Rebuild frontend/modules (auto-reloaded by Keyline)
npm run tauri dev                # Run with Vite HMR
npm run tauri build --no-bundle  # Build Windows release executable
```
