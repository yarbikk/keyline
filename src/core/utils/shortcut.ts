const MODIFIER_CODES = new Set([
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
  "ShiftLeft",
  "ShiftRight",
  "MetaLeft",
  "MetaRight",
]);

const CODE_TO_NAME: Record<string, string> = {
  Space: "Space",
  Tab: "Tab",
  Enter: "Enter",
  Backspace: "Backspace",
  Escape: "Escape",
  Backquote: "`",
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Insert: "Insert",
  Delete: "Delete",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  CapsLock: "CapsLock",
};

function codeToToken(code: string): string | null {
  if (MODIFIER_CODES.has(code)) {
    return null;
  }
  if (code.startsWith("Key") && code.length === 4) {
    return code.slice(3).toUpperCase();
  }
  if (code.startsWith("Digit") && code.length === 6) {
    return code.slice(5);
  }
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) {
    return code;
  }
  return CODE_TO_NAME[code] ?? null;
}

function tokenToCode(token: string): string | null {
  const lower = token.trim().toLowerCase();
  if (lower.length === 1) {
    const ch = lower[0];
    if (ch >= "a" && ch <= "z") {
      return `Key${ch.toUpperCase()}`;
    }
    if (ch >= "0" && ch <= "9") {
      return `Digit${ch}`;
    }
    const punct: Record<string, string> = {
      "`": "Backquote",
      "-": "Minus",
      "=": "Equal",
      "[": "BracketLeft",
      "]": "BracketRight",
      "\\": "Backslash",
      ";": "Semicolon",
      "'": "Quote",
      ",": "Comma",
      ".": "Period",
      "/": "Slash",
    };
    return punct[ch] ?? null;
  }

  const named: Record<string, string> = {
    space: "Space",
    tab: "Tab",
    enter: "Enter",
    return: "Enter",
    backspace: "Backspace",
    escape: "Escape",
    esc: "Escape",
    backquote: "Backquote",
    tilde: "Backquote",
    minus: "Minus",
    equal: "Equal",
    bracketleft: "BracketLeft",
    bracketright: "BracketRight",
    backslash: "Backslash",
    semicolon: "Semicolon",
    quote: "Quote",
    comma: "Comma",
    period: "Period",
    slash: "Slash",
    insert: "Insert",
    delete: "Delete",
    del: "Delete",
    home: "Home",
    end: "End",
    pageup: "PageUp",
    pgup: "PageUp",
    pagedown: "PageDown",
    pgdn: "PageDown",
    arrowup: "ArrowUp",
    up: "ArrowUp",
    arrowdown: "ArrowDown",
    down: "ArrowDown",
    arrowleft: "ArrowLeft",
    left: "ArrowLeft",
    arrowright: "ArrowRight",
    right: "ArrowRight",
    capslock: "CapsLock",
  };
  if (named[lower]) {
    return named[lower];
  }
  if (/^f([1-9]|1[0-9]|2[0-4])$/.test(lower)) {
    return lower.toUpperCase();
  }
  return null;
}

export function keyboardEventToShortcut(
  e: KeyboardEvent,
  requireModifier = true,
): string | null {
  const keyToken = codeToToken(e.code);
  if (!keyToken) {
    return null;
  }

  const mods: string[] = [];
  if (e.ctrlKey) mods.push("Ctrl");
  if (e.altKey) mods.push("Alt");
  if (e.shiftKey) mods.push("Shift");
  if (e.metaKey) mods.push("Super");

  if (requireModifier && mods.length === 0) {
    return null;
  }

  return [...mods, keyToken].join("+");
}

export function matchesShortcutEvent(
  e: KeyboardEvent,
  shortcut: string,
): boolean {
  const parts = shortcut
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    return false;
  }

  let needCtrl = false;
  let needAlt = false;
  let needShift = false;
  let needMeta = false;
  let mainToken: string | null = null;

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === "ctrl" || lower === "control") {
      needCtrl = true;
    } else if (lower === "alt" || lower === "option") {
      needAlt = true;
    } else if (lower === "shift") {
      needShift = true;
    } else if (
      lower === "super" ||
      lower === "win" ||
      lower === "meta" ||
      lower === "cmd" ||
      lower === "command"
    ) {
      needMeta = true;
    } else {
      mainToken = part;
    }
  }

  if (!mainToken) {
    return false;
  }

  if (
    e.ctrlKey !== needCtrl ||
    e.altKey !== needAlt ||
    e.shiftKey !== needShift ||
    e.metaKey !== needMeta
  ) {
    return false;
  }

  const expectedCode = tokenToCode(mainToken);
  if (expectedCode) {
    return e.code === expectedCode;
  }
  return e.key.toLowerCase() === mainToken.toLowerCase();
}

export function formatShortcutParts(shortcut: string): string[] {
  return shortcut
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
}
