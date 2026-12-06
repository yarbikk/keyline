const EN_CHARS = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`";
const RU_CHARS = "йцукенгшщзхъфывапролджэячсмитьбюё";

function mapString(input: string, from: string, to: string): string {
  let out = "";
  for (const ch of input.toLowerCase()) {
    const idx = from.indexOf(ch);
    out += idx >= 0 ? to[idx] : ch;
  }
  return out;
}

export function enToRu(input: string): string {
  return mapString(input, EN_CHARS, RU_CHARS);
}

export function ruToEn(input: string): string {
  return mapString(input, RU_CHARS, EN_CHARS);
}

const RU_TO_EN_MAP: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

const EN_TO_RU_DIGRAPHS: [string, string][] = [
  ["shch", "щ"],
  ["sch", "щ"],
  ["zh", "ж"],
  ["kh", "х"],
  ["ts", "ц"],
  ["ch", "ч"],
  ["sh", "ш"],
  ["yu", "ю"],
  ["ya", "я"],
  ["yo", "ё"],
  ["ye", "е"],
  ["oo", "у"],
  ["ee", "и"],
  ["ea", "и"],
  ["ck", "к"],
  ["ph", "ф"],
  ["th", "т"],
];

const EN_TO_RU_SINGLE: Record<string, string> = {
  a: "а",
  b: "б",
  c: "к",
  d: "д",
  e: "е",
  f: "ф",
  g: "г",
  h: "х",
  i: "и",
  j: "дж",
  k: "к",
  l: "л",
  m: "м",
  n: "н",
  o: "о",
  p: "п",
  q: "к",
  r: "р",
  s: "с",
  t: "т",
  u: "у",
  v: "в",
  w: "в",
  x: "кс",
  y: "й",
  z: "з",
};

const CROSS_LANG_ALIASES: Record<string, string[]> = {
  стим: ["steam"],
  дота: ["dota"],
  дота2: ["dota 2"],
  кс: ["counter-strike"],
  кс2: ["counter-strike 2"],
  ксго: ["counter-strike"],
  контра: ["counter-strike"],
  дискорд: ["discord"],
  дс: ["discord"],
  телега: ["telegram"],
  телеграм: ["telegram"],
  тг: ["telegram"],
  хром: ["chrome", "google chrome"],
  гугл: ["google", "chrome"],
  файрфокс: ["firefox"],
  фаерфокс: ["firefox"],
  лиса: ["firefox"],
  мозила: ["firefox"],
  эдж: ["edge", "microsoft edge"],
  брейв: ["brave"],
  опера: ["opera"],
  код: ["code", "visual studio code"],
  вскод: ["visual studio code", "code"],
  вс: ["visual studio"],
  студия: ["studio", "visual studio"],
  обс: ["obs"],
  фотошоп: ["photoshop"],
  фш: ["photoshop"],
  фигма: ["figma"],
  блендер: ["blender"],
  юнити: ["unity"],
  анрил: ["unreal"],
  блокнот: ["notepad"],
  калькулятор: ["calculator"],
  кальк: ["calculator"],
  проводник: ["explorer"],
  терминал: ["terminal"],
  консоль: ["terminal", "cmd"],
  повершелл: ["powershell"],
  параметры: ["settings"],
  настройки: ["settings"],
  спотифай: ["spotify"],
  влц: ["vlc"],
  архиватор: ["7-zip", "winrar"],
  винрар: ["winrar"],
  гит: ["git"],
  питон: ["python"],
  джава: ["java"],
  нода: ["node"],
  майнкрафт: ["minecraft"],
  ведьмак: ["witcher"],
  киберпанк: ["cyberpunk"],
  эпик: ["epic games"],
  егс: ["epic games"],
  баттлнет: ["battle.net"],
  лол: ["league of legends"],
  валорант: ["valorant"],
  пабг: ["pubg"],
  апекс: ["apex legends"],
  гта: ["grand theft auto", "gta"],
  рдр: ["red dead redemption"],
  террария: ["terraria"],
  сталкер: ["stalker"],
  скайрим: ["skyrim"],
  фоллаут: ["fallout"],
  дум: ["doom"],
  портал: ["portal"],
  халф: ["half-life"],
  тимс: ["teams"],
  зум: ["zoom"],
  ворд: ["word"],
  эксель: ["excel"],
  паверпоинт: ["powerpoint"],
  диспетчер: ["task manager"],
  реестр: ["regedit", "registry"],
};

export function transliterateRuToEn(input: string): string {
  const lower = input.toLowerCase();
  let out = "";
  for (const ch of lower) {
    out += RU_TO_EN_MAP[ch] ?? ch;
  }
  return out;
}

function transliterateRuToEnAlt(input: string): string {
  const base = transliterateRuToEn(input);
  return base.replace(/kh/g, "h").replace(/k/g, "c");
}

export function transliterateEnToRu(input: string): string {
  const lower = input.toLowerCase();
  let out = "";
  let i = 0;

  while (i < lower.length) {
    let matched = false;
    for (const [digraph, ru] of EN_TO_RU_DIGRAPHS) {
      if (lower.startsWith(digraph, i)) {
        out += ru;
        i += digraph.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      const ch = lower[i];
      out += EN_TO_RU_SINGLE[ch] ?? ch;
      i++;
    }
  }

  return out;
}

function hasCyrillic(text: string): boolean {
  return /[а-яё]/i.test(text);
}

function hasLatin(text: string): boolean {
  return /[a-z]/i.test(text);
}

function collectAliasMatches(term: string, out: Set<string>): void {
  const clean = term.trim().toLowerCase();
  if (!clean) return;

  const exact = CROSS_LANG_ALIASES[clean];
  if (exact) {
    for (const target of exact) {
      out.add(target);
    }
  }

  if (clean.length >= 2) {
    for (const [key, targets] of Object.entries(CROSS_LANG_ALIASES)) {
      if (key.startsWith(clean) && key !== clean) {
        for (const target of targets) {
          out.add(target);
        }
      }
    }
  }
}

export function expandCrossLanguageQueries(query: string): string[] {
  const base = query.trim().toLowerCase();
  if (!base) {
    return [""];
  }

  const variants = new Set<string>([base]);

  if (hasCyrillic(base)) {
    collectAliasMatches(base, variants);
    variants.add(transliterateRuToEn(base));
    const alt = transliterateRuToEnAlt(base);
    if (alt !== transliterateRuToEn(base)) {
      variants.add(alt);
    }
  } else if (hasLatin(base)) {
    const ruLayout = enToRu(base);
    collectAliasMatches(ruLayout, variants);
    variants.add(transliterateEnToRu(base));
  }

  const result: string[] = [];
  for (const item of variants) {
    const trimmed = item.trim();
    if (trimmed) {
      result.push(trimmed);
      if (result.length >= 5) {
        break;
      }
    }
  }
  return result;
}

export async function searchCrossLanguage<T>(
  query: string,
  fetchVariant: (q: string) => Promise<T[]>,
  getId: (item: T) => string,
  getScore: (item: T) => number,
): Promise<T[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return fetchVariant(query);
  }

  const variants = expandCrossLanguageQueries(trimmed);
  const batches = await Promise.all(variants.map((q) => fetchVariant(q)));
  const merged = new Map<string, { item: T; rank: number }>();

  batches.forEach((items, variantIdx) => {
    const bonus = variantIdx === 0 ? 5 : 0;
    for (const item of items) {
      const id = getId(item);
      const rank = getScore(item) + bonus;
      const existing = merged.get(id);
      if (!existing || rank > existing.rank) {
        merged.set(id, { item, rank });
      }
    }
  });

  const sorted = Array.from(merged.values())
    .sort((a, b) => b.rank - a.rank)
    .map((entry) => entry.item);

  const cap = Math.max(20, batches[0]?.length ?? 0);
  return sorted.slice(0, cap);
}

export function getQueryVariants(query: string): string[] {
  const base = query.trim().toLowerCase();
  if (!base) {
    return [""];
  }

  const variants = new Set<string>([base, ruToEn(base), enToRu(base)]);
  for (const expanded of expandCrossLanguageQueries(base)) {
    variants.add(expanded);
  }
  return Array.from(variants);
}

export function matchesAnyVariant(haystack: string, query: string): boolean {
  const normalized = haystack.toLowerCase();
  return getQueryVariants(query).some((variant) => normalized.includes(variant));
}
