import { COMMON_WORDS } from './common-words';

/** Lowercase, straight apostrophes, no surrounding punctuation. */
export function cleanWord(w: string): string {
  return w
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '')
    .replace(/^'+|'+$/g, '');
}

/** Same cleaning for a phrase (word by word, single spaces). */
export function cleanPhrase(text: string): string {
  return text.split(/\s+/).map(cleanWord).filter(Boolean).join(' ');
}

/** Likely dictionary forms of an inflected word: "sensors" → "sensor", "tried" → "try"… */
export function lemmaCandidates(w: string): string[] {
  const out = [w];
  const add = (x: string) => x.length > 1 && !out.includes(x) && out.push(x);
  if (w.endsWith("'s")) add(w.slice(0, -2));
  if (w.endsWith('ies')) add(`${w.slice(0, -3)}y`);
  if (w.endsWith('es')) add(w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss')) add(w.slice(0, -1));
  if (w.endsWith('ied')) add(`${w.slice(0, -3)}y`);
  if (w.endsWith('ed')) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
    if (/(.)\1ed$/.test(w)) add(w.slice(0, -3));
  }
  if (w.endsWith('ing')) {
    add(w.slice(0, -3));
    add(`${w.slice(0, -3)}e`);
    if (/(.)\1ing$/.test(w)) add(w.slice(0, -4));
  }
  if (w.endsWith('ly')) add(w.slice(0, -2));
  return out;
}

export type Dict = Map<string, string>;

/** Merge sources; later ones win. Keys are cleaned. */
export function buildDict(...sources: Record<string, string>[]): Dict {
  const m: Dict = new Map();
  for (const s of [COMMON_WORDS, ...sources]) for (const [k, v] of Object.entries(s)) m.set(cleanPhrase(k), v);
  return m;
}

export interface Lookup {
  /** The form found in the dictionary (may differ from what was tapped). */
  key: string;
  es: string;
}

export function lookup(dict: Dict, text: string): Lookup | null {
  const phrase = cleanPhrase(text);
  if (!phrase) return null;
  const direct = dict.get(phrase);
  if (direct) return { key: phrase, es: direct };
  if (phrase.includes(' ')) return null;
  for (const c of lemmaCandidates(phrase)) {
    const hit = dict.get(c);
    if (hit) return { key: c, es: hit };
  }
  return null;
}

/** Word-by-word glosses for a phrase with no direct entry. */
export function glossWords(dict: Dict, text: string): { word: string; es: string | null }[] {
  return text
    .split(/\s+/)
    .map((w) => cleanWord(w))
    .filter(Boolean)
    .map((w) => ({ word: w, es: lookup(dict, w)?.es ?? null }));
}

/** Longest glossary phrase (2–5 words) starting at each token, for highlighting multi-word expressions. */
export function phraseSpans(tokens: string[], dict: Dict, glossKeys: Set<string>): { start: number; end: number; key: string }[] {
  const spans: { start: number; end: number; key: string }[] = [];
  const clean = tokens.map(cleanWord);
  for (let i = 0; i < clean.length; i++) {
    for (let n = Math.min(6, clean.length - i); n >= 2; n--) {
      const k = clean.slice(i, i + n).join(' ');
      if (glossKeys.has(k) && dict.has(k)) {
        spans.push({ start: i, end: i + n - 1, key: k });
        i += n - 1;
        break;
      }
    }
  }
  return spans;
}

/** Google Translate page for any text the dictionary can't cover (opens in a new tab). */
export const googleTranslateUrl = (text: string) =>
  `https://translate.google.com/?sl=en&tl=es&op=translate&text=${encodeURIComponent(text.slice(0, 1000))}`;
