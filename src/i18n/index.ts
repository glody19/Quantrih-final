// Runtime translation layer shared by the whole app.
//
// French and English are written directly in the components (tx("English", "Français")).
// Every other language is a dictionary keyed by the English text, loaded on demand
// from ./locales/<code>.ts, so adding a language never touches the components again.

export type Language = "en" | "fr" | "de" | "nl" | "es" | "ja" | "hi";

export const LANGUAGES: Language[] = ["en", "fr", "de", "nl", "es", "ja", "hi"];

export const isLanguage = (v: unknown): v is Language =>
  typeof v === "string" && (LANGUAGES as string[]).includes(v);

export interface LocaleDict {
  /** Keys of the t("...") dictionary. */
  keys?: Record<string, string>;
  /** Translations keyed by the exact English text. Placeholders are {0}, {1}... */
  text?: Record<string, string>;
}

const loaders: Partial<Record<Language, () => Promise<{ default: LocaleDict }>>> = {
  ja: () => import("./locales/ja"),
  hi: () => import("./locales/hi"),
};

const dicts: Partial<Record<Language, LocaleDict>> = {};
let current: Language = "en";

export function getCurrentLanguage(): Language {
  return current;
}

export function setCurrentLanguage(l: Language) {
  current = l;
}

export function hasLoader(l: Language) {
  return !!loaders[l];
}

export function isLoaded(l: Language) {
  return !loaders[l] || !!dicts[l];
}

const FONTS: Partial<Record<Language, string>> = {
  ja: "Noto+Sans+JP:wght@400;500;600;700",
  hi: "Noto+Sans+Devanagari:wght@400;500;600;700",
};

function loadFont(l: Language) {
  const fam = FONTS[l];
  if (!fam || typeof document === "undefined") return;
  const id = `font-${l}`;
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${fam}&display=swap`;
  document.head.appendChild(link);
}

export async function loadLanguage(l: Language): Promise<void> {
  loadFont(l);
  const load = loaders[l];
  if (!load || dicts[l]) return;
  const mod = await load();
  dicts[l] = mod.default;
}

export function dictKey(key: string): string | undefined {
  return dicts[current]?.keys?.[key];
}

/** Look up the current language's version of an English text. */
export function lookup(en: string): string {
  if (current === "en" || current === "fr") return en;
  const hit = dicts[current]?.text?.[en];
  if (hit !== undefined) return hit;
  // Tolerate surrounding spaces in the source text.
  const trimmed = en.trim();
  if (trimmed !== en) {
    const h2 = dicts[current]?.text?.[trimmed];
    if (h2 !== undefined) return en.replace(trimmed, h2);
  }
  return en;
}

/** Pick the text for the current language: French as written, others from the dictionary. */
export function tx(en: string, fr: string): string {
  if (current === "fr") return fr;
  if (current === "en") return en;
  return lookup(en);
}

function fill(pattern: string, args: unknown[]) {
  return pattern.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < args.length ? String(args[Number(i)]) : m));
}

/** Same as tx for texts with values inside: tx("{0} years", "{0} ans", n). */
export function txf(en: string, fr: string, ...args: unknown[]): string {
  if (current === "fr") return fill(fr, args);
  if (current === "en") return fill(en, args);
  return fill(lookup(en), args);
}

const cache = new Map<Language, WeakMap<object, unknown>>();

function deepTranslate(v: unknown): unknown {
  if (typeof v === "string") return lookup(v);
  if (Array.isArray(v)) return v.map(deepTranslate);
  if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype && !("$$typeof" in v)) {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) out[k] = deepTranslate(val);
    return out;
  }
  return v;
}

/**
 * Pick the current language's entry from a table such as { en: ..., fr: ... }.
 * Languages missing from the table are built from the English entry and the dictionary.
 * The second argument is ignored: it only keeps the call sites readable.
 */
export function pickLang<T>(table: { en: T } | Record<string, T> | undefined | null, _lang?: unknown): T {
  if (!table) return undefined as unknown as T;
  const tb = table as Record<string, T>;
  if (current in tb && tb[current] !== undefined) return tb[current];
  const en = tb.en;
  if (en === undefined) return en;
  if (current === "fr") return (tb.fr ?? en) as T;
  if (typeof en !== "object" || en === null) return deepTranslate(en) as T;
  let wm = cache.get(current);
  if (!wm) cache.set(current, (wm = new WeakMap()));
  if (!dicts[current]) return en;
  if (wm.has(en as object)) return wm.get(en as object) as T;
  const out = deepTranslate(en) as T;
  wm.set(en as object, out);
  return out;
}

/** Locale for Intl / toLocaleString in the current language. */
export function intlLocale(): string {
  switch (current) {
    case "fr": return "fr-FR";
    case "de": return "de-DE";
    case "nl": return "nl-NL";
    case "es": return "es-ES";
    case "ja": return "ja-JP";
    case "hi": return "hi-IN";
    default: return "en-US";
  }
}
