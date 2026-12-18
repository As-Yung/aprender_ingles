import type { Level, LevelId } from '../../content/types';
import { shuffle, type Rng } from '../practice/generators';

/**
 * Dictation logic (no React): build the pool of things to dictate per level, compare what the
 * learner typed word by word (tolerant with case, punctuation, apostrophes, numbers and small
 * typos) and score the answer.
 */

export type DictationMode = 'words' | 'short' | 'long';

export const MODE_INFO: Record<DictationMode, { emoji: string; label: string; hint: string }> = {
  words: { emoji: '🔤', label: 'Words', hint: 'Single words and short expressions' },
  short: { emoji: '💬', label: 'Short sentences', hint: '3 to 7 words' },
  long: { emoji: '📜', label: 'Long sentences', hint: '8 words or more' },
};

export const ROUND_SIZE = 10;

export interface DictationItem {
  /** Stable id (the English text). */
  id: string;
  en: string;
  /** Spanish translation, when the course has one. */
  es: string;
  levelId: LevelId;
  topicTitle: string;
  /** Vocabulary keys (`level/topic/term`) whose term appears in the text: a miss turns them into Bug Hunt bugs. */
  wordKeys: string[];
}

const wordCount = (s: string) => tokenize(s).length;

export function modeFor(text: string): DictationMode {
  const n = wordCount(text);
  if (n <= 2) return 'words';
  return n <= 7 ? 'short' : 'long';
}

/** Everything that can be dictated in a level, without duplicates. All of it has natural audio. */
export function collectItems(level: Level): DictationItem[] {
  const out = new Map<string, DictationItem>();
  for (const topic of level.topics) {
    const es = new Map<string, string>();
    const keyFor = (term: string) => `${level.id}/${topic.id}/${term}`;
    const add = (en: string | undefined, tr = '') => {
      const text = en?.trim();
      if (!text || out.has(text)) return;
      const n = wordCount(text);
      if (n === 0 || n > 18) return;
      const norm = ` ${normalize(text)} `;
      const wordKeys = topic.vocabulary
        .filter((v) => {
          const t = normalize(v.term);
          return t && norm.includes(` ${t} `);
        })
        .map((v) => keyFor(v.term));
      out.set(text, { id: text, en: text, es: tr || es.get(text) || '', levelId: level.id, topicTitle: topic.title, wordKeys });
    };
    topic.vocabulary.forEach((v) => es.set(v.example.trim(), v.exampleEs));
    topic.conversation.lines.forEach((l) => es.set(l.en.trim(), l.es));
    topic.conversation.usefulPhrases.forEach((p) => es.set(p.en.trim(), p.es));
    topic.notes.forEach((n) => n.kind === 'examples' && n.items.forEach((e) => es.set(e.en.trim(), e.es)));

    topic.vocabulary.forEach((v) => {
      // Only plain terms (no slashes or brackets like "a / an" or "(to) be").
      if (!/[/()…]/.test(v.term)) add(v.term, v.es);
    });
    (topic.dictation ?? []).forEach((d) => add(d));
    topic.vocabulary.forEach((v) => add(v.example, v.exampleEs));
    topic.conversation.usefulPhrases.forEach((p) => add(p.en, p.es));
    topic.conversation.lines.forEach((l) => add(l.en, l.es));
  }
  return [...out.values()];
}

/** Recently dictated texts are left for last so a new round feels fresh. */
export function pickRound(items: DictationItem[], mode: DictationMode, recent: string[] = [], size = ROUND_SIZE, rng: Rng = Math.random): DictationItem[] {
  const pool = items.filter((i) => modeFor(i.en) === mode);
  const seen = new Set(recent);
  const fresh = shuffle(pool.filter((i) => !seen.has(i.id)), rng);
  const old = shuffle(pool.filter((i) => seen.has(i.id)), rng);
  return [...fresh, ...old].slice(0, size);
}

// ---------------------------------------------------------------- comparing

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

/** Lowercase, straight apostrophes, no punctuation. */
export function normalizeWord(w: string): string {
  const s = w
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[^a-z0-9'%-]+/g, '')
    .replace(/^['-]+|['-]+$/g, '');
  return /^\d+$/.test(s) && Number(s) <= 20 ? NUMBERS[Number(s)]! : s;
}

function normalize(s: string): string {
  return tokenize(s).map(normalizeWord).join(' ');
}

/** Words as written (punctuation attached), splitting on spaces and dashes between words. */
export function tokenize(s: string): string[] {
  return s
    .split(/\s+|(?<=\w)[—–](?=\w)/)
    .filter((w) => normalizeWord(w).length > 0);
}

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]!;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j]!;
      dp[j] = Math.min(dp[j]! + 1, dp[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length]!;
}

/** A small typo: one letter wrong (two in long words) or a missing apostrophe ("dont"). */
export function isClose(expected: string, typed: string): boolean {
  if (!expected || !typed || expected === typed) return false;
  if (expected.replace(/'/g, '') === typed.replace(/'/g, '')) return true;
  if (expected.length < 4) return false;
  return editDistance(expected, typed) <= (expected.length >= 8 ? 2 : 1);
}

export type TokenStatus = 'ok' | 'close' | 'wrong' | 'missing' | 'extra';

export interface DiffToken {
  status: TokenStatus;
  /** The correct word (as written in the sentence). Empty for extra words. */
  expected: string;
  /** What the learner typed for it. Empty for missing words. */
  typed: string;
}

/** Word-by-word alignment between the right answer and what was typed. */
export function diffWords(expectedText: string, typedText: string): DiffToken[] {
  const a = tokenize(expectedText);
  const b = tokenize(typedText);
  const na = a.map(normalizeWord);
  const nb = b.map(normalizeWord);
  const cost = (i: number, j: number) => (na[i] === nb[j] ? 0 : isClose(na[i]!, nb[j]!) ? 0.4 : 1.5);
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + cost(i - 1, j - 1));
  const out: DiffToken[] = [];
  let i = a.length;
  let j = b.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && Math.abs(dp[i]![j]! - (dp[i - 1]![j - 1]! + cost(i - 1, j - 1))) < 1e-9) {
      const c = cost(i - 1, j - 1);
      out.push({ status: c === 0 ? 'ok' : c < 1 ? 'close' : 'wrong', expected: a[i - 1]!, typed: b[j - 1]! });
      i--;
      j--;
    } else if (i > 0 && Math.abs(dp[i]![j]! - (dp[i - 1]![j]! + 1)) < 1e-9) {
      out.push({ status: 'missing', expected: a[i - 1]!, typed: '' });
      i--;
    } else {
      out.push({ status: 'extra', expected: '', typed: b[j - 1]! });
      j--;
    }
  }
  return out.reverse();
}

/** 0..1: right words count 1, small typos 0.5; extra words also lower the score. */
export function scoreDiff(diff: DiffToken[]): number {
  const expected = diff.filter((d) => d.status !== 'extra').length;
  const extra = diff.length - expected;
  if (expected === 0) return 0;
  const got = diff.reduce((s, d) => s + (d.status === 'ok' ? 1 : d.status === 'close' ? 0.5 : 0), 0);
  return Math.max(0, Math.min(1, got / (expected + extra)));
}

/** Using the hint (first letters) caps the score of that item. */
export const HINT_CAP = 0.7;
/** An answer counts as right from this score on. */
export const PASS = 0.85;

export function scoreAnswer(expected: string, typed: string, usedHint = false): { diff: DiffToken[]; score: number } {
  const diff = diffWords(expected, typed);
  const raw = scoreDiff(diff);
  return { diff, score: usedHint ? Math.min(raw, HINT_CAP) : raw };
}

/** "Hello, my name is Ana." → "H____, m_ n___ i_ A__." */
export function hintFor(text: string): string {
  return text.replace(/[A-Za-z0-9]+/g, (w) => w[0] + '_'.repeat(w.length - 1));
}

/** Vocabulary keys of an item whose term was typed wrong (for Bug Hunt). */
export function missedWordKeys(item: DictationItem, diff: DiffToken[]): { missed: string[]; right: string[] } {
  const bad = new Set(diff.filter((d) => d.status === 'wrong' || d.status === 'missing').map((d) => normalizeWord(d.expected)));
  const missed: string[] = [];
  const right: string[] = [];
  for (const key of item.wordKeys) {
    const term = key.split('/').slice(2).join('/');
    const words = tokenize(term).map(normalizeWord);
    (words.some((w) => bad.has(w)) ? missed : right).push(key);
  }
  return { missed, right };
}

// ---------------------------------------------------------------- local stats

const RECENT_KEY = 'ai.dictation.recent';
const BEST_KEY = 'ai.dictation.best';

export function getRecent(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function addRecent(ids: string[]): void {
  const next = [...ids, ...getRecent().filter((x) => !ids.includes(x))].slice(0, 300);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked */
  }
}

export type BestMap = Partial<Record<string, number>>;

export function getBest(): BestMap {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}');
    return v && typeof v === 'object' ? (v as BestMap) : {};
  } catch {
    return {};
  }
}

/** Saves the best % per level and mode (`a1/short`). Returns true when it is a new record. */
export function saveBest(levelId: LevelId, mode: DictationMode, pct: number): boolean {
  const best = getBest();
  const key = `${levelId}/${mode}`;
  if ((best[key] ?? -1) >= pct) return false;
  best[key] = pct;
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    /* ignore */
  }
  return true;
}
