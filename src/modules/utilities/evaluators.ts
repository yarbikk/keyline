import { enToRu, ruToEn } from "../../core/utils/keyboardLayout";

// ---------- Safe Math Parser ----------

type Token =
  | { type: "num"; value: number }
  | { type: "op"; value: string }
  | { type: "id"; value: string }
  | { type: "paren"; value: "(" | ")" };

function tokenizeMath(input: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (ch === " " || ch === "\t") {
      i++;
      continue;
    }

    if ((ch >= "0" && ch <= "9") || ch === ".") {
      let end = i;
      let dots = 0;
      while (end < input.length) {
        const c = input[end];
        if (c >= "0" && c <= "9") {
          end++;
        } else if (c === "." && dots === 0) {
          dots++;
          end++;
        } else {
          break;
        }
      }
      const num = Number(input.slice(i, end));
      if (!Number.isFinite(num)) return null;
      tokens.push({ type: "num", value: num });
      i = end;
      continue;
    }

    if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z")) {
      let end = i;
      while (end < input.length && /[a-zA-Z0-9_]/.test(input[end])) {
        end++;
      }
      tokens.push({ type: "id", value: input.slice(i, end).toLowerCase() });
      i = end;
      continue;
    }

    if ("+-*/%^".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }

    if (ch === "(" || ch === ")") {
      tokens.push({ type: "paren", value: ch });
      i++;
      continue;
    }

    return null;
  }

  return tokens;
}

function evalTokens(tokens: Token[]): number | null {
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpr(): number | null {
    let left = parseTerm();
    if (left === null) return null;

    while (peek()?.type === "op" && (peek()?.value === "+" || peek()?.value === "-")) {
      const op = (consume() as { type: "op"; value: string }).value;
      const right = parseTerm();
      if (right === null) return null;
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parsePower();
    if (left === null) return null;

    while (
      peek()?.type === "op" &&
      (peek()?.value === "*" || peek()?.value === "/" || peek()?.value === "%")
    ) {
      const op = (consume() as { type: "op"; value: string }).value;
      const right = parsePower();
      if (right === null) return null;
      if (op === "*") left *= right;
      else if (op === "/") {
        if (right === 0) return null;
        left /= right;
      } else {
        if (right === 0) return null;
        left %= right;
      }
    }
    return left;
  }

  function parsePower(): number | null {
    const base = parseUnary();
    if (base === null) return null;

    if (peek()?.type === "op" && peek()?.value === "^") {
      consume();
      const exp = parsePower();
      if (exp === null) return null;
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number | null {
    const t = peek();
    if (t?.type === "op" && (t.value === "+" || t.value === "-")) {
      consume();
      const val = parseUnary();
      if (val === null) return null;
      return t.value === "-" ? -val : val;
    }
    return parsePrimary();
  }

  function parsePrimary(): number | null {
    const t = peek();
    if (!t) return null;

    if (t.type === "num") {
      consume();
      return t.value;
    }

    if (t.type === "paren" && t.value === "(") {
      consume();
      const val = parseExpr();
      if (val === null) return null;
      const close = consume();
      if (!close || close.type !== "paren" || close.value !== ")") return null;
      return val;
    }

    if (t.type === "id") {
      consume();
      if (t.value === "pi") return Math.PI;
      if (t.value === "e") return Math.E;

      const next = peek();
      if (next?.type === "paren" && next.value === "(") {
        consume();
        const arg = parseExpr();
        if (arg === null) return null;
        const close = consume();
        if (!close || close.type !== "paren" || close.value !== ")") return null;
        switch (t.value) {
          case "sqrt":
            return arg < 0 ? null : Math.sqrt(arg);
          case "abs":
            return Math.abs(arg);
          case "round":
            return Math.round(arg);
          case "floor":
            return Math.floor(arg);
          case "ceil":
            return Math.ceil(arg);
          case "sin":
            return Math.sin(arg);
          case "cos":
            return Math.cos(arg);
          case "tan":
            return Math.tan(arg);
          case "log":
          case "ln":
            return arg <= 0 ? null : Math.log(arg);
          case "log10":
            return arg <= 0 ? null : Math.log10(arg);
          default:
            return null;
        }
      }
      return null;
    }

    return null;
  }

  const res = parseExpr();
  if (res === null || pos !== tokens.length || !Number.isFinite(res)) {
    return null;
  }
  return res;
}

export function formatNumber(n: number): string {
  if (Number.isInteger(n)) {
    return n.toString();
  }
  return Number(n.toFixed(8)).toString();
}

export function evaluateCalculator(raw: string): {
  expression: string;
  result: string;
} | null {
  const trimmed = raw.trim().replace(/,/g, ".");
  if (!trimmed) return null;

  // "20% of 1500" or "20% от 1500"
  const pctOf = trimmed.match(
    /^(-?\d+(?:\.\d+)?)\s*%\s*(?:of|от)\s*(-?\d+(?:\.\d+)?)$/i,
  );
  if (pctOf) {
    const pct = Number(pctOf[1]);
    const base = Number(pctOf[2]);
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      return {
        expression: `${pct}% of ${base}`,
        result: formatNumber((base * pct) / 100),
      };
    }
  }

  // "1500 + 15%" or "1500 - 15%"
  const pctAddSub = trimmed.match(
    /^(-?\d+(?:\.\d+)?)\s*([+-])\s*(\d+(?:\.\d+)?)\s*%$/,
  );
  if (pctAddSub) {
    const base = Number(pctAddSub[1]);
    const sign = pctAddSub[2];
    const pct = Number(pctAddSub[3]);
    if (Number.isFinite(base) && Number.isFinite(pct)) {
      const delta = (base * pct) / 100;
      const val = sign === "+" ? base + delta : base - delta;
      return {
        expression: `${base} ${sign} ${pct}%`,
        result: formatNumber(val),
      };
    }
  }

  // Must contain an operator or function call so plain numbers don't trigger calculator
  if (!/[+\-*/%^()]/.test(trimmed)) {
    return null;
  }

  const normalized = trimmed.replace(/\*\*/g, "^");
  const tokens = tokenizeMath(normalized);
  if (!tokens || tokens.length === 0) return null;

  const val = evalTokens(tokens);
  if (val === null) return null;

  return {
    expression: trimmed,
    result: formatNumber(val),
  };
}

// ---------- Unit & Radix Converter ----------

interface UnitDef {
  group: "data" | "length" | "mass" | "time";
  factor: number; // relative to base (bytes, meters, grams, seconds)
  label: string;
}

const UNIT_MAP: Record<string, UnitDef> = {
  b: { group: "data", factor: 1, label: "B" },
  byte: { group: "data", factor: 1, label: "B" },
  bytes: { group: "data", factor: 1, label: "B" },
  kb: { group: "data", factor: 1024, label: "KB" },
  mb: { group: "data", factor: 1024 ** 2, label: "MB" },
  gb: { group: "data", factor: 1024 ** 3, label: "GB" },
  tb: { group: "data", factor: 1024 ** 4, label: "TB" },

  mm: { group: "length", factor: 0.001, label: "mm" },
  cm: { group: "length", factor: 0.01, label: "cm" },
  m: { group: "length", factor: 1, label: "m" },
  km: { group: "length", factor: 1000, label: "km" },
  in: { group: "length", factor: 0.0254, label: "in" },
  inch: { group: "length", factor: 0.0254, label: "in" },
  ft: { group: "length", factor: 0.3048, label: "ft" },
  mi: { group: "length", factor: 1609.344, label: "mi" },
  mile: { group: "length", factor: 1609.344, label: "mi" },
  miles: { group: "length", factor: 1609.344, label: "mi" },

  mg: { group: "mass", factor: 0.001, label: "mg" },
  g: { group: "mass", factor: 1, label: "g" },
  kg: { group: "mass", factor: 1000, label: "kg" },
  oz: { group: "mass", factor: 28.349523125, label: "oz" },
  lb: { group: "mass", factor: 453.59237, label: "lb" },
  lbs: { group: "mass", factor: 453.59237, label: "lb" },

  ms: { group: "time", factor: 0.001, label: "ms" },
  s: { group: "time", factor: 1, label: "s" },
  sec: { group: "time", factor: 1, label: "s" },
  m_time: { group: "time", factor: 60, label: "min" },
  min: { group: "time", factor: 60, label: "min" },
  mins: { group: "time", factor: 60, label: "min" },
  h: { group: "time", factor: 3600, label: "h" },
  hr: { group: "time", factor: 3600, label: "h" },
  hrs: { group: "time", factor: 3600, label: "h" },
  d: { group: "time", factor: 86400, label: "d" },
  day: { group: "time", factor: 86400, label: "d" },
  days: { group: "time", factor: 86400, label: "d" },
};

export interface ConversionResult {
  title: string;
  subtitle: string;
  copyValue: string;
}

function convertTemp(value: number, from: string, to: string): number | null {
  let celsius: number;
  if (from === "c") celsius = value;
  else if (from === "f") celsius = (value - 32) * (5 / 9);
  else if (from === "k") celsius = value - 273.15;
  else return null;

  if (to === "c") return celsius;
  if (to === "f") return celsius * (9 / 5) + 32;
  if (to === "k") return celsius + 273.15;
  return null;
}

export function evaluateConversion(raw: string): ConversionResult | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Radix literal: 0xff or 0b101101
  if (/^0x[0-9a-f]+$/i.test(trimmed)) {
    const n = parseInt(trimmed, 16);
    if (Number.isSafeInteger(n)) {
      return {
        title: `${n}`,
        subtitle: `${trimmed.toLowerCase()} in decimal · bin ${n.toString(2)}`,
        copyValue: String(n),
      };
    }
  }
  if (/^0b[01]+$/i.test(trimmed)) {
    const n = parseInt(trimmed.slice(2), 2);
    if (Number.isSafeInteger(n)) {
      return {
        title: `${n}`,
        subtitle: `${trimmed.toLowerCase()} in decimal · hex 0x${n.toString(16).toUpperCase()}`,
        copyValue: String(n),
      };
    }
  }

  // Radix conversion: "255 to hex", "0xff to bin", "42 to oct"
  const radixMatch = trimmed.match(
    /^(0x[0-9a-f]+|0b[01]+|\d+)\s+(?:to|in|в)\s+(hex|bin|oct|dec)$/i,
  );
  if (radixMatch) {
    const src = radixMatch[1].toLowerCase();
    const target = radixMatch[2].toLowerCase();
    let n: number;
    if (src.startsWith("0x")) n = parseInt(src, 16);
    else if (src.startsWith("0b")) n = parseInt(src.slice(2), 2);
    else n = parseInt(src, 10);

    if (Number.isSafeInteger(n)) {
      const formatted =
        target === "hex"
          ? `0x${n.toString(16).toUpperCase()}`
          : target === "bin"
            ? `0b${n.toString(2)}`
            : target === "oct"
              ? `0o${n.toString(8)}`
              : `${n}`;
      return {
        title: formatted,
        subtitle: `${radixMatch[1]} → ${target.toUpperCase()}`,
        copyValue: formatted,
      };
    }
  }

  // Unit conversion: "100 gb to mb", "70 kg in lb", "100 c to f"
  const unitMatch = trimmed.match(
    /^(-?\d+(?:[.,]\d+)?)\s*([a-z]+)\s+(?:to|in|в)\s+([a-z]+)$/i,
  );
  if (!unitMatch) return null;

  const val = Number(unitMatch[1].replace(",", "."));
  const fromKey = unitMatch[2].toLowerCase();
  const toKey = unitMatch[3].toLowerCase();
  if (!Number.isFinite(val)) return null;

  if (["c", "f", "k"].includes(fromKey) && ["c", "f", "k"].includes(toKey)) {
    const out = convertTemp(val, fromKey, toKey);
    if (out === null) return null;
    const formatted = `${formatNumber(out)} °${toKey.toUpperCase()}`;
    return {
      title: formatted,
      subtitle: `${val} °${fromKey.toUpperCase()} → °${toKey.toUpperCase()}`,
      copyValue: formatNumber(out),
    };
  }

  const fromUnit = UNIT_MAP[fromKey];
  const toUnit = UNIT_MAP[toKey];
  if (!fromUnit || !toUnit || fromUnit.group !== toUnit.group) {
    return null;
  }

  const resultVal = (val * fromUnit.factor) / toUnit.factor;
  const formatted = `${formatNumber(resultVal)} ${toUnit.label}`;
  return {
    title: formatted,
    subtitle: `${val} ${fromUnit.label} → ${toUnit.label}`,
    copyValue: formatNumber(resultVal),
  };
}

// ---------- Color Parser ----------

export interface ColorResult {
  hex: string;
  rgb: string;
  hsl: string;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

export function evaluateColor(raw: string): ColorResult | null {
  const trimmed = raw.trim();
  let r: number;
  let g: number;
  let b: number;

  const hexMatch = trimmed.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (hexMatch && trimmed.startsWith("#")) {
    const clean = hexMatch[1];
    if (clean.length === 3) {
      r = parseInt(clean[0] + clean[0], 16);
      g = parseInt(clean[1] + clean[1], 16);
      b = parseInt(clean[2] + clean[2], 16);
    } else {
      r = parseInt(clean.slice(0, 2), 16);
      g = parseInt(clean.slice(2, 4), 16);
      b = parseInt(clean.slice(4, 6), 16);
    }
  } else {
    const rgbMatch = trimmed.match(
      /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i,
    );
    if (!rgbMatch) return null;
    r = Number(rgbMatch[1]);
    g = Number(rgbMatch[2]);
    b = Number(rgbMatch[3]);
    if (r > 255 || g > 255 || b > 255) return null;
  }

  const hex =
    "#" +
    [r, g, b]
      .map((c) => c.toString(16).padStart(2, "0"))
      .join("")
      .toLowerCase();
  const [h, s, l] = rgbToHsl(r, g, b);

  return {
    hex,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${h}, ${s}%, ${l}%)`,
  };
}

// ---------- Generators ----------

const PASS_CHARS =
  "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_+=";

export function generatePassword(length = 16): string {
  const safeLen = Math.max(6, Math.min(128, Math.floor(length)));
  const bytes = new Uint32Array(safeLen);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < safeLen; i++) {
    out += PASS_CHARS[bytes[i] % PASS_CHARS.length];
  }
  return out;
}

const LOREM_SENTENCES = [
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit.",
  "Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
  "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.",
  "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum.",
  "Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia.",
];

export function generateLorem(sentences = 2): string {
  const count = Math.max(1, Math.min(10, Math.floor(sentences)));
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(LOREM_SENTENCES[i % LOREM_SENTENCES.length]);
  }
  return out.join(" ");
}

// ---------- Text Transforms ----------

export function toBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary);
}

export function fromBase64Utf8(b64: string): string | null {
  try {
    const binary = atob(b64.trim());
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export function convertLayoutAuto(text: string): string {
  const hasCyrillic = /[а-яёА-ЯЁ]/.test(text);
  return hasCyrillic ? ruToEn(text) : enToRu(text);
}

export function toCaseVariants(text: string): {
  camel: string;
  snake: string;
  kebab: string;
  upper: string;
} {
  const words = text
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[\s_\-]+/)
    .filter(Boolean);

  const lowerWords = words.map((w) => w.toLowerCase());
  const camel = lowerWords
    .map((w, idx) => (idx === 0 ? w : w[0].toUpperCase() + w.slice(1)))
    .join("");

  return {
    camel: camel || text,
    snake: lowerWords.join("_") || text,
    kebab: lowerWords.join("-") || text,
    upper: text.toUpperCase(),
  };
}
