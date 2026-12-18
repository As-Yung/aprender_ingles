import type { SrsCard } from '../srs/leitner';
import { sanitizeMediaWords, type MediaWordMap } from './mediaWords';
import { sanitizeMisses, type MissMap } from './misses';
import { sanitizePlacement, type PlacementResult } from '../../modules/placement/placement';

export type MediaLevel = 'a1' | 'a2' | 'b1' | 'b2' | 'c1' | 'c2';
const MEDIA_LEVELS: MediaLevel[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];

/** Best accuracy (0..100) reached in one song or scene, per learner level it was played at. */
export type MediaResult = Partial<Record<MediaLevel, number>>;
/** clave: `song:${id}` o `scene:${id}` */
export type MediaMap = Record<string, MediaResult>;

export interface SectionProgress {
  completed: boolean;
  /** 0..100 */
  score?: number;
  updatedAt: number;
}

export interface ProgressData {
  version: 1;
  /** clave: `${levelId}/${topicId}` → sección → progreso */
  topics: Record<string, Record<string, SectionProgress>>;
  /** clave: `${levelId}/${topicId}/${term}` */
  srs: Record<string, SrsCard>;
  streak: { lastDay: string; count: number };
  /** clave: `${levelId}/${topicId}/${term}` → palabras falladas para repasar. */
  misses: MissMap;
  /** Best results in songs and scenes (used by the lesson exams). */
  media: MediaMap;
  /** Words missed in songs/scenes (`media/<kind>/<term>`): meaning + line, for Bug Hunt. */
  mediaWords: MediaWordMap;
  /** Last placement-test result (level to study) and past attempts. */
  placement?: PlacementResult;
}

export const emptyProgress = (): ProgressData => ({
  version: 1,
  topics: {},
  srs: {},
  streak: { lastDay: '', count: 0 },
  misses: {},
  media: {},
  mediaWords: {},
});

export interface ProgressRepository {
  load(userId: string): Promise<ProgressData>;
  /** Saves and returns what was stored (the streak may be joined with another device's). */
  save(userId: string, data: ProgressData): Promise<ProgressData>;
}

/** Valida/sanea datos externos antes de usarlos (defensa ante datos manipulados). */
export function sanitizeProgress(raw: unknown): ProgressData {
  const base = emptyProgress();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<ProgressData>;
  if (r.topics && typeof r.topics === 'object') base.topics = r.topics;
  if (r.srs && typeof r.srs === 'object') base.srs = r.srs;
  if (r.streak && typeof r.streak.count === 'number' && typeof r.streak.lastDay === 'string') base.streak = r.streak;
  base.misses = sanitizeMisses(r.misses);
  base.media = sanitizeMedia(r.media);
  base.mediaWords = sanitizeMediaWords(r.mediaWords);
  const placement = sanitizePlacement(r.placement);
  if (placement) base.placement = placement;
  return base;
}

const MEDIA_KEY = /^(song|scene):[a-z0-9-]{1,80}$/;

/** Keeps only well-formed `song:`/`scene:` results with levels and 0..100 scores. */
export function sanitizeMedia(raw: unknown): MediaMap {
  const out: MediaMap = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>).slice(0, 2000)) {
    if (!MEDIA_KEY.test(key) || !val || typeof val !== 'object') continue;
    const res: MediaResult = {};
    for (const lv of MEDIA_LEVELS) {
      const v = (val as Record<string, unknown>)[lv];
      if (typeof v === 'number' && Number.isFinite(v)) res[lv] = Math.max(0, Math.min(100, Math.round(v)));
    }
    if (Object.keys(res).length) out[key] = res;
  }
  return out;
}
