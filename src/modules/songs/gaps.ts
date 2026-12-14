import type { LevelId } from '../../content/types';
import { baseForm, isBasic } from './basicWords';
import { isSlang, type LyricLine } from './difficulty';

/**
 * Builds the "fill the missing word" exercise from synced lyrics, adapted to the learner level:
 *   A1–B1: pick the word from 4 options · B2: type it (first letter shown) · C1–C2: type it, no hints.
 *   Low levels get fewer gaps and everyday words; high levels get more gaps, rarer words and slang.
 * The limits per level are also enforced by the server (song_run_start).
 */
export interface LevelRule {
  /** Maximum number of gaps in one song (same as the server). */
  maxGaps: number;
  /** Put a gap every N lines with words. */
  every: number;
  /** Gaps per line (C2 can have two). */
  perLine: number;
  mode: 'choice' | 'type';
  hint: boolean;
  /** Which words are preferred as gaps. */
  prefer: 'basic' | 'any' | 'rare';
  /** Base points for a right answer (same as the server). */
  points: number;
}

export const LEVEL_RULES: Record<LevelId, LevelRule> = {
  a1: { maxGaps: 10, every: 3, perLine: 1, mode: 'choice', hint: false, prefer: 'basic', points: 50 },
  a2: { maxGaps: 14, every: 2, perLine: 1, mode: 'choice', hint: false, prefer: 'basic', points: 60 },
  b1: { maxGaps: 18, every: 2, perLine: 1, mode: 'choice', hint: false, prefer: 'any', points: 70 },
  b2: { maxGaps: 22, every: 1, perLine: 1, mode: 'type', hint: true, prefer: 'any', points: 85 },
  c1: { maxGaps: 26, every: 1, perLine: 1, mode: 'type', hint: false, prefer: 'rare', points: 100 },
  c2: { maxGaps: 30, every: 1, perLine: 2, mode: 'type', hint: false, prefer: 'rare', points: 120 },
};

export type Piece = { kind: 'text'; text: string } | { kind: 'gap'; gap: number };

export interface ExerciseLine {
  t: number;
  /** When the line ends (next line start, capped). */
  end: number;
  text: string;
  pieces: Piece[];
  gaps: number[];
}

export interface Gap {
  index: number;
  line: number;
  answer: string;
  options?: string[];
  hint?: string;
}

export interface Exercise {
  lines: ExerciseLine[];
  gaps: Gap[];
  rule: LevelRule;
}

/** Tiny deterministic PRNG so the same song + level + seed gives the same exercise. */
function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TOKEN = /[A-Za-z]+(?:['’][A-Za-z]+)*['’]?/g;
const TOO_EASY = new Set(['the', 'and', 'you', 'but', 'for', 'are', 'was', 'his', 'her', 'its', 'our', 'she', 'him', 'too', 'yeah', 'ooh', 'whoa', 'woah', 'hey', 'na', 'la', 'oh', 'uh']);

export function normalizeWord(w: string): string {
  return w
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/in'$/, 'ing')
    .replace(/[^a-z']/g, '')
    .replace(/'/g, '');
}

export const checkAnswer = (gap: Gap, typed: string) => normalizeWord(typed) === normalizeWord(gap.answer) && typed.trim() !== '';

function score(word: string, prefer: LevelRule['prefer']): number {
  const w = word.toLowerCase().replace(/’/g, "'");
  if (w.length < 3 || TOO_EASY.has(w)) return -1;
  const basic = isBasic(w);
  const slang = isSlang(w);
  if (prefer === 'basic') return basic && !slang ? 2 + Math.min(w.length, 6) / 6 : w.length <= 5 && !slang ? 0.5 : -1;
  if (prefer === 'any') return (basic ? 1.5 : 2) + Math.min(w.length, 8) / 8;
  return (basic ? 0.6 : 2.5) + (slang ? 1 : 0) + Math.min(w.length, 9) / 9;
}

export function buildExercise(lyrics: LyricLine[], level: LevelId, seed: number, rules: Record<LevelId, LevelRule> = LEVEL_RULES): Exercise {
  const rule = rules[level];
  const rand = rng(seed);
  const lines: ExerciseLine[] = [];
  for (let i = 0; i < lyrics.length; i++) {
    const l = lyrics[i]!;
    if (!l.text) continue;
    // Empty LRC lines mark instrumental breaks: the sung line ends there.
    const next = lyrics[i + 1]?.t ?? l.t + 6;
    lines.push({ t: l.t, end: Math.min(next, l.t + 12), text: l.text, pieces: [{ kind: 'text', text: l.text }], gaps: [] });
  }

  // Which lines get a gap: spread evenly over the song, then cap to maxGaps.
  const candidates = lines.map((_, i) => i).filter((i) => (lines[i]!.text.match(TOKEN) ?? []).some((w) => score(w, rule.prefer) > 0));
  const wanted = Math.min(rule.maxGaps, Math.ceil(candidates.length / rule.every) * rule.perLine);
  const lineCount = Math.min(candidates.length, Math.ceil(wanted / rule.perLine));
  const chosen = new Set<number>();
  for (let k = 0; k < lineCount; k++) {
    const pos = Math.floor(((k + 0.3 + rand() * 0.4) * candidates.length) / lineCount);
    chosen.add(candidates[Math.min(pos, candidates.length - 1)]!);
  }

  const allWords = [...new Set(lines.flatMap((l) => (l.text.match(TOKEN) ?? []).map((w) => w.replace(/’/g, "'"))))];
  const gaps: Gap[] = [];
  let lastAnswer = '';
  for (const li of [...chosen].sort((a, b) => a - b)) {
    if (gaps.length >= rule.maxGaps) break;
    const line = lines[li]!;
    const tokens = [...line.text.matchAll(TOKEN)].map((m) => ({ word: m[0], at: m.index ?? 0, s: score(m[0], rule.prefer) + rand() * 0.8 }));
    const picks = tokens
      .filter((t) => t.s > 0 && normalizeWord(t.word) !== lastAnswer)
      .sort((a, b) => b.s - a.s)
      .slice(0, Math.min(rule.perLine, rule.maxGaps - gaps.length))
      .sort((a, b) => a.at - b.at);
    if (!picks.length) continue;
    const pieces: Piece[] = [];
    let cursor = 0;
    for (const p of picks) {
      if (p.at > cursor) pieces.push({ kind: 'text', text: line.text.slice(cursor, p.at) });
      const answer = p.word.replace(/’/g, "'");
      const gap: Gap = { index: gaps.length, line: li, answer };
      if (rule.mode === 'choice') gap.options = options(answer, allWords, rand);
      if (rule.hint) gap.hint = answer.charAt(0);
      pieces.push({ kind: 'gap', gap: gap.index });
      line.gaps.push(gap.index);
      gaps.push(gap);
      lastAnswer = normalizeWord(answer);
      cursor = p.at + p.word.length;
    }
    if (cursor < line.text.length) pieces.push({ kind: 'text', text: line.text.slice(cursor) });
    line.pieces = pieces;
  }
  return { lines, gaps, rule };
}

const FALLBACK = ['light', 'night', 'heart', 'dream', 'world', 'time', 'fire', 'home', 'road', 'mind', 'sound', 'rain'];

function options(answer: string, pool: string[], rand: () => number): string[] {
  const base = baseForm(answer);
  const norm = normalizeWord(answer);
  const seen = new Set([norm]);
  const similar = [...pool, ...FALLBACK]
    .filter((w) => w.length >= 3 && !TOO_EASY.has(w.toLowerCase()))
    .map((w) => ({ w: matchCase(w, answer), d: Math.abs(w.length - answer.length) + (w.charAt(0).toLowerCase() === answer.charAt(0).toLowerCase() ? 0 : 1) + rand() * 2 }))
    .sort((a, b) => a.d - b.d);
  const out = [answer];
  for (const { w } of similar) {
    const n = normalizeWord(w);
    if (seen.has(n) || baseForm(w) === base) continue;
    seen.add(n);
    out.push(w);
    if (out.length === 4) break;
  }
  // Shuffle
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function matchCase(w: string, model: string): string {
  const lower = w.toLowerCase();
  const m = model.charAt(0);
  return m === m.toUpperCase() && m !== m.toLowerCase() ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
}
