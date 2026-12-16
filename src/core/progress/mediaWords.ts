import { MASTER_AFTER, type MissMap } from './misses';

/**
 * Words missed in songs and scenes (solo and PvP). They become Bug Hunt bugs like lesson words,
 * but they are not course vocabulary, so the word, its meaning and the line it was heard in are kept here.
 * Miss key: `media/<kind>/<term>` (same shape as `${level}/${topic}/${term}`, so the miss map works as is).
 */
export type MediaKind = 'song' | 'scene';

export interface MediaWord {
  term: string;
  /** Spanish meaning ('' when unknown: Bug Hunt then uses only fill-the-gap and spelling). */
  es: string;
  /** The line it was heard in (the gap is taken from it). */
  line: string;
  /** Song or scene title. */
  source: string;
}

export type MediaWordMap = Record<string, MediaWord>;

/** Most media words kept (older, squashed ones go first). Keeps the progress row small. */
export const MAX_MEDIA_WORDS = 150;

export const mediaKey = (kind: MediaKind, term: string) => `media/${kind}/${normTerm(term)}`;

export const isMediaKey = (key: string) => key.startsWith('media/');

export function normTerm(term: string): string {
  return term
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .slice(0, 60);
}

const cut = (s: unknown, n: number) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n) : '');

/** Stores the word info (the newest line/source wins; a known meaning is never replaced by an empty one). */
export function putMediaWord(map: MediaWordMap, key: string, w: MediaWord, misses: MissMap): MediaWordMap {
  const prev = map[key];
  const next: MediaWordMap = { ...map, [key]: { term: cut(w.term, 60), es: cut(w.es, 120) || prev?.es || '', line: cut(w.line, 200), source: cut(w.source, 100) } };
  const keys = Object.keys(next);
  if (keys.length <= MAX_MEDIA_WORDS) return next;
  // Drop the least useful: squashed first, then the oldest.
  const score = (k: string) => {
    const r = misses[k];
    return (r && r.ok < MASTER_AFTER ? 1e15 : 0) + (r?.last ?? 0);
  };
  keys.sort((a, b) => score(a) - score(b));
  for (const k of keys.slice(0, keys.length - MAX_MEDIA_WORDS)) if (k !== key) delete next[k];
  return next;
}

/** Validates data from the server (it may have been tampered with). */
export function sanitizeMediaWords(raw: unknown): MediaWordMap {
  const out: MediaWordMap = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, MAX_MEDIA_WORDS * 2)) {
    if (!/^media\/(song|scene)\/.{1,60}$/.test(k) || !v || typeof v !== 'object') continue;
    const r = v as Record<string, unknown>;
    const term = cut(r.term, 60);
    if (!term) continue;
    out[k] = { term, es: cut(r.es, 120), line: cut(r.line, 200), source: cut(r.source, 100) };
  }
  return out;
}
