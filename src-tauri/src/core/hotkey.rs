use crate::core::config::CoreConfig;
use crate::core::window;
use tauri::AppHandle;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

pub fn apply_hotkey_config(app: &AppHandle, core_cfg: &CoreConfig) -> Result<(), String> {
    let _ = app.global_shortcut().unregister_all();

    let trimmed = core_cfg.hotkey.trim();
    if !trimmed.is_empty()
        && !trimmed.eq_ignore_ascii_case("none")
        && !trimmed.eq_ignore_ascii_case("off")
    {
        let shortcut = parse_shortcut(trimmed)?;
        app.global_shortcut()
            .on_shortcut(shortcut, |app_handle, _shortcut, event| {
                if event.state() == ShortcutState::Pressed {
                    window::toggle_launcher(app_handle);
                }
            })
            .map_err(|e| format!("Failed to register '{}': {e}", trimmed))?;
    }

    Ok(())
}

fn parse_shortcut(input: &str) -> Result<Shortcut, String> {
    let parts: Vec<&str> = input
        .split('+')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .collect();

    if parts.is_empty() {
        return Err("Empty shortcut".to_string());
    }

    let mut modifiers = Modifiers::empty();
    let mut key_code: Option<Code> = None;

    for (idx, part) in parts.iter().enumerate() {
        let lower = part.to_lowercase();
        let is_last = idx == parts.len() - 1;

        match lower.as_str() {
            "ctrl" | "control" => modifiers |= Modifiers::CONTROL,
            "alt" | "option" => modifiers |= Modifiers::ALT,
            "shift" => modifiers |= Modifiers::SHIFT,
            "super" | "win" | "meta" | "cmd" | "command" => modifiers |= Modifiers::SUPER,
            _ => {
                if !is_last {
                    return Err(format!("Unknown modifier '{part}' in '{input}'"));
                }
                key_code = Some(parse_key_code(&lower)?);
            }
        }
    }

    let code = key_code.ok_or_else(|| format!("Shortcut '{input}' is missing a main key"))?;
    let mods = if modifiers.is_empty() {
        None
    } else {
        Some(modifiers)
    };
    Ok(Shortcut::new(mods, code))
}

fn parse_key_code(token: &str) -> Result<Code, String> {
    if token.len() == 1 {
        let ch = token.chars().next().unwrap_or_default();
        return match ch {
            'a' => Ok(Code::KeyA),
            'b' => Ok(Code::KeyB),
            'c' => Ok(Code::KeyC),
            'd' => Ok(Code::KeyD),
            'e' => Ok(Code::KeyE),
            'f' => Ok(Code::KeyF),
            'g' => Ok(Code::KeyG),
            'h' => Ok(Code::KeyH),
            'i' => Ok(Code::KeyI),
            'j' => Ok(Code::KeyJ),
            'k' => Ok(Code::KeyK),
            'l' => Ok(Code::KeyL),
            'm' => Ok(Code::KeyM),
            'n' => Ok(Code::KeyN),
            'o' => Ok(Code::KeyO),
            'p' => Ok(Code::KeyP),
            'q' => Ok(Code::KeyQ),
            'r' => Ok(Code::KeyR),
            's' => Ok(Code::KeyS),
            't' => Ok(Code::KeyT),
            'u' => Ok(Code::KeyU),
            'v' => Ok(Code::KeyV),
            'w' => Ok(Code::KeyW),
            'x' => Ok(Code::KeyX),
            'y' => Ok(Code::KeyY),
            'z' => Ok(Code::KeyZ),
            '0' => Ok(Code::Digit0),
            '1' => Ok(Code::Digit1),
            '2' => Ok(Code::Digit2),
            '3' => Ok(Code::Digit3),
            '4' => Ok(Code::Digit4),
            '5' => Ok(Code::Digit5),
            '6' => Ok(Code::Digit6),
            '7' => Ok(Code::Digit7),
            '8' => Ok(Code::Digit8),
            '9' => Ok(Code::Digit9),
            '`' => Ok(Code::Backquote),
            '-' => Ok(Code::Minus),
            '=' => Ok(Code::Equal),
            '[' => Ok(Code::BracketLeft),
            ']' => Ok(Code::BracketRight),
            '\\' => Ok(Code::Backslash),
            ';' => Ok(Code::Semicolon),
            '\'' => Ok(Code::Quote),
            ',' => Ok(Code::Comma),
            '.' => Ok(Code::Period),
            '/' => Ok(Code::Slash),
            _ => Err(format!("Unsupported key '{token}'")),
        };
    }

    match token {
        "space" => Ok(Code::Space),
        "tab" => Ok(Code::Tab),
        "enter" | "return" => Ok(Code::Enter),
        "backspace" => Ok(Code::Backspace),
        "escape" | "esc" => Ok(Code::Escape),
        "backquote" | "tilde" => Ok(Code::Backquote),
        "minus" => Ok(Code::Minus),
        "equal" | "plus" => Ok(Code::Equal),
        "bracketleft" => Ok(Code::BracketLeft),
        "bracketright" => Ok(Code::BracketRight),
        "backslash" => Ok(Code::Backslash),
        "semicolon" => Ok(Code::Semicolon),
        "quote" => Ok(Code::Quote),
        "comma" => Ok(Code::Comma),
        "period" => Ok(Code::Period),
        "slash" => Ok(Code::Slash),
        "insert" => Ok(Code::Insert),
        "delete" | "del" => Ok(Code::Delete),
        "home" => Ok(Code::Home),
        "end" => Ok(Code::End),
        "pageup" | "pgup" => Ok(Code::PageUp),
        "pagedown" | "pgdn" => Ok(Code::PageDown),
        "arrowup" | "up" => Ok(Code::ArrowUp),
        "arrowdown" | "down" => Ok(Code::ArrowDown),
        "arrowleft" | "left" => Ok(Code::ArrowLeft),
        "arrowright" | "right" => Ok(Code::ArrowRight),
        "capslock" => Ok(Code::CapsLock),
        "f1" => Ok(Code::F1),
        "f2" => Ok(Code::F2),
        "f3" => Ok(Code::F3),
        "f4" => Ok(Code::F4),
        "f5" => Ok(Code::F5),
        "f6" => Ok(Code::F6),
        "f7" => Ok(Code::F7),
        "f8" => Ok(Code::F8),
        "f9" => Ok(Code::F9),
        "f10" => Ok(Code::F10),
        "f11" => Ok(Code::F11),
        "f12" => Ok(Code::F12),
        "f13" => Ok(Code::F13),
        "f14" => Ok(Code::F14),
        "f15" => Ok(Code::F15),
        "f16" => Ok(Code::F16),
        "f17" => Ok(Code::F17),
        "f18" => Ok(Code::F18),
        "f19" => Ok(Code::F19),
        "f20" => Ok(Code::F20),
        "f21" => Ok(Code::F21),
        "f22" => Ok(Code::F22),
        "f23" => Ok(Code::F23),
        "f24" => Ok(Code::F24),
        _ => Err(format!("Unsupported key '{token}'")),
    }
}
