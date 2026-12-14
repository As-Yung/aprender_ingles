import type { LevelId } from '../../content/types';
import { analyzeScene, scoreScene, type SceneDifficulty, type SceneGenre, type SceneLine, type SceneStats } from './difficulty';

/**
 * 🎬 Scene Practice catalogue.
 *
 * Every scene is an OFFICIAL clip uploaded by the studio, the TV network or a licensed clip channel
 * (Movieclips, Rotten Tomatoes TV…) that allows embedding. We play only a short excerpt of it
 * (`start` → `end`, usually 20–45 s) and keep only the few lines spoken in that excerpt, with their
 * times, so the learner can fill the gaps. Full subtitles or scripts are NEVER stored here.
 * Lines and times were checked against the clip's own English captions (scene research, 2026-12).
 *
 * The same ids, genres, difficulty and excerpt lengths are in supabase/migrations/*_scene_*.sql
 * (the server only scores scenes it knows). A test checks both lists match.
 */
export interface Phrase {
  /** Exactly as heard (must appear in one of the lines). */
  text: string;
  /** Meaning in plain English. */
  meaning: string;
  /** Spanish help. */
  es: string;
}

export interface Scene {
  id: string;
  /** Series or movie name. */
  show: string;
  /** What happens in the scene (English, short). */
  title: string;
  kind: 'series' | 'movie';
  year: number;
  genre: SceneGenre;
  youtubeId: string;
  /** Channel that uploaded the clip (shown as credit). */
  channel: string;
  /** Excerpt, in seconds of the video. */
  start: number;
  end: number;
  lines: SceneLine[];
  phrases: Phrase[];
  /** 0 clear … 1 strong regional accent. */
  accent: number;
  /** 0 one voice at a time … 1 people talk over each other / loud background. */
  overlap: number;
  accentName?: string;
  tech?: boolean;
  note?: string;
}

export const SCENES: Scene[] = [];

export const findScene = (id: string | undefined) => SCENES.find((s) => s.id === id);
export const sceneLength = (s: Scene) => Math.round(s.end - s.start);

const statCache = new Map<string, SceneStats>();
export function sceneStats(s: Scene): SceneStats {
  let st = statCache.get(s.id);
  if (!st) {
    st = analyzeScene(s.lines, s.end);
    statCache.set(s.id, st);
  }
  return st;
}

const cache = new Map<string, SceneDifficulty>();
export function sceneDifficulty(s: Scene): SceneDifficulty {
  let d = cache.get(s.id);
  if (!d) {
    d = scoreScene(sceneStats(s), s.genre, { accent: s.accent, overlap: s.overlap, idioms: s.phrases.length });
    cache.set(s.id, d);
  }
  return d;
}

const ORDER: LevelId[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];
/** Scenes that fit a learner level: from two levels below up to one level above. */
export function fitsLevel(s: Scene, level: LevelId): boolean {
  const diff = ORDER.indexOf(sceneDifficulty(s).level) - ORDER.indexOf(level);
  return diff <= 1 && diff >= -2;
}
