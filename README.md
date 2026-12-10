# Keyline

Modular desktop launcher for Windows built with Tauri v2, Rust, React, and TypeScript.

## Features
- **Applications (`apps`)**: Start Menu, Desktop, UWP/Store apps with real Windows icon extraction and cross-language search (EN/RU keyboard layout + phonetic transliteration).
- **Steam Games (`steam`)**: Auto-discovers installed Steam libraries and games with icons and library/store/folder actions.
- **Windows Utilities (`windows-utilities`)**: System tools (`taskmgr`, `devmgmt`, `services`, `regedit`, env vars), power/session controls with confirmation, Recycle Bin, Flush DNS, Local IP, quick folders, process killer (`kill <name>`), and smart Windows CMD / Run command execution (`> cmd`, known CLI/GUI commands, paths, and automatic fallback with UAC/silent modes).
- **Web Search & Quicklinks (`web-search`)**: Open URLs directly without prefixes (`github.com`, `https://...`, `localhost:3000`), search prefixes (`g`, `yt`, `gh`, `tr`, `wiki`, `ddg`, `ya`), and custom Quicklinks.
- **Utilities (`utilities`)**: Calculator & percentages, unit/radix converter, colors, time/Unix timestamps, UUID/password/Lorem generators, Base64/URL/case/layout transforms, and quick background timers.
- **Appearance (`raycast-layout`)**: Fully customizable launcher UI (colors, strokes, corner radii, opacity, presets, JSON import/export).
- **General Settings (`general-settings`)**: Runtime configuration for global hotkey, window geometry/placement, autostart, and live disk UI reloading.
- **Favorites & Recent History**: Pin items (`Ctrl+P`), reorder Favorites (`Alt+↑`/`Alt+↓`), and access recently launched apps/games right in Suggestions.
- **Interactive Guide & Keyline Info**: Built-in **New to Keyline** interactive guide (`guide`/`гайд`) and **Keyline Info** panel (`info`/`инфо` or footer button) showing version, runtime mode, active modules, and config/UI paths.

## Structure
- `src/core/` — Contracts, module registry, IPC layer, launcher shell, stores, and layout/shortcut utilities.
- `src/modules/` — Modular frontend features (`apps`, `steam`, `windows-utilities`, `web-search`, `utilities`, `appearance`, `general-settings`).
- `src-tauri/src/core/` — Window management, DWM window effects, tray, hotkeys, runtime config, and live `castui` protocol loader.
- `src-tauri/src/modules/` — Native Rust modules (`apps`, `steam`, `windows_utils`).

## Development & Build
```bash
npm install
npm run build                    # Rebuild frontend/modules (auto-reloaded by Keyline)
npm run tauri dev                # Run with Vite HMR
npm run tauri build --no-bundle  # Build Windows release executable
```
