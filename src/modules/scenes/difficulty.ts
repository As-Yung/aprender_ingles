import { baseForm, isBasic } from '../songs/basicWords';
import { isSlang, words } from '../songs/difficulty';

/**
 * Difficulty of a TV / movie scene for listening practice (0–100). Real dialogue is hard for
 * different reasons than songs, so the score mixes:
 *   - speed: words per second while people talk (from the timed lines)
 *   - vocabulary: share of words outside a basic ~900-word list
 *   - slang & idioms: informal forms (gonna, y'all…) + idioms/phrasal verbs marked in the scene
 *   - accent: 0 = clear General American … 1 = strong regional accent (Scottish, Brummie…)
 *   - overlap: people talking over each other, noise, music, whispering
 *   - genre: typical clarity (animation is very clear; thrillers whisper; sci-fi has jargon)
 */
export type SceneGenre = 'animation' | 'sitcom' | 'comedy' | 'drama' | 'scifi' | 'thriller';

export const SCENE_GENRES: { id: SceneGenre; label: string; emoji: string; es: string; base: number }[] = [
  { id: 'animation', label: 'Animation', emoji: '🧸', es: 'Animación: voces muy claras', base: 0 },
  { id: 'sitcom', label: 'Sitcom', emoji: '🛋️', es: 'Comedia de situación: diálogos cortos, chistes rápidos', base: 0.3 },
  { id: 'comedy', label: 'Comedy', emoji: '😂', es: 'Comedia: ironía y juegos de palabras', base: 0.35 },
  { id: 'drama', label: 'Drama', emoji: '🎭', es: 'Drama: emociones, a veces susurros', base: 0.4 },
  { id: 'scifi', label: 'Sci-fi', emoji: '🚀', es: 'Ciencia ficción: vocabulario técnico', base: 0.55 },
  { id: 'thriller', label: 'Thriller', emoji: '🕵️', es: 'Suspenso: voz baja, tensión, jerga técnica', base: 0.6 },
];

export const sceneGenreInfo = (g: SceneGenre) => SCENE_GENRES.find((x) => x.id === g) ?? SCENE_GENRES[1]!;

export interface SceneLine {
  /** Start, seconds from the start of the VIDEO. */
  t: number;
  /** Who speaks (shown in small letters). */
  who?: string;
  text: string;
}

export interface SceneStats {
  wps: number;
  rareShare: number;
  slangPer100: number;
  totalWords: number;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

/** Measures the excerpt. `end` = when the last line finishes. */
export function analyzeScene(lines: SceneLine[], end: number): SceneStats {
  let talk = 0;
  let total = 0;
  const all: string[] = [];
  lines.forEach((l, i) => {
    const w = words(l.text);
    all.push(...w);
    const next = lines[i + 1]?.t ?? end;
    // A pause longer than the words need doesn't count as talking.
    talk += Math.max(0.3, Math.min(next - l.t, w.length * 1.2 + 1.5));
    total += w.length;
  });
  // Names (Flash, Zootopia, Houston…) are not vocabulary: skip capitalized words that are not
  // at the start of a sentence.
  const names = new Set(
    lines.flatMap((l) => [...l.text.matchAll(/(?<![.!?…"“]\s|^)\b([A-Z][a-zA-Z]+)/g)].map((m) => m[1]!.toLowerCase()).filter((w) => w !== 'i')),
  );
  const distinct = [...new Set(all.map(baseForm))].filter((w) => !names.has(w));
  const rare = distinct.filter((w) => !isBasic(w) && !isSlang(w)).length;
  return {
    wps: round(talk ? total / talk : 0),
    rareShare: round(distinct.length ? rare / distinct.length : 0),
    slangPer100: round(all.length ? (all.filter(isSlang).length * 100) / all.length : 0, 1),
    totalWords: all.length,
  };
}

export interface SceneDifficultyParts {
  speed: number;
  vocabulary: number;
  slang: number;
  accent: number;
  overlap: number;
  genre: number;
}

export type Tier = 'easy' | 'medium' | 'hard' | 'expert';
export type CefrLevel = 'a1' | 'a2' | 'b1' | 'b2' | 'c1' | 'c2';

export interface SceneDifficulty {
  score: number;
  tier: Tier;
  level: CefrLevel;
  parts: SceneDifficultyParts;
}

export const WEIGHTS: Record<keyof SceneDifficultyParts, number> = {
  speed: 0.3,
  vocabulary: 0.2,
  slang: 0.15,
  accent: 0.15,
  overlap: 0.1,
  genre: 0.1,
};

export interface SceneTraits {
  /** 0 clear General American/RP … 1 very strong regional accent. */
  accent: number;
  /** 0 one person at a time, quiet … 1 people talk over each other, loud music/noise. */
  overlap: number;
  /** Number of idioms / phrasal verbs / slang expressions in the excerpt (the phrase list). */
  idioms: number;
}

export function scoreScene(stats: SceneStats, genre: SceneGenre, traits: SceneTraits): SceneDifficulty {
  const parts: SceneDifficultyParts = {
    speed: clamp01((stats.wps - 1.2) / 2.3),
    vocabulary: clamp01((stats.rareShare - 0.08) / 0.32),
    slang: clamp01(stats.slangPer100 / 5 + traits.idioms / 12),
    accent: clamp01(traits.accent),
    overlap: clamp01(traits.overlap),
    genre: sceneGenreInfo(genre).base,
  };
  const raw = 100 * (Object.keys(WEIGHTS) as (keyof SceneDifficultyParts)[]).reduce((s, k) => s + WEIGHTS[k] * parts[k], 0);
  const score = Math.round(Math.max(0, Math.min(100, raw)));
  return {
    score,
    tier: score < 25 ? 'easy' : score < 38 ? 'medium' : score < 52 ? 'hard' : 'expert',
    level: score < 15 ? 'a1' : score < 25 ? 'a2' : score < 34 ? 'b1' : score < 43 ? 'b2' : score < 52 ? 'c1' : 'c2',
    parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, round(v)])) as unknown as SceneDifficultyParts,
  };
}
