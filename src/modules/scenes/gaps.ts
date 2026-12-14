import type { LevelId } from '../../content/types';
import type { LevelRule } from '../songs/gaps';

/**
 * Gap rules for scenes. An excerpt has only ~6–14 lines, so there are fewer gaps than in a song,
 * but the same idea: A1–B1 pick from 4 options, B2 types with the first letter, C1–C2 type freely.
 * maxGaps and points must match scene_levels in the migration (a test checks it).
 */
export const SCENE_RULES: Record<LevelId, LevelRule> = {
  a1: { maxGaps: 4, every: 2, perLine: 1, mode: 'choice', hint: false, prefer: 'basic', points: 50 },
  a2: { maxGaps: 5, every: 2, perLine: 1, mode: 'choice', hint: false, prefer: 'basic', points: 60 },
  b1: { maxGaps: 6, every: 1, perLine: 1, mode: 'choice', hint: false, prefer: 'any', points: 70 },
  b2: { maxGaps: 8, every: 1, perLine: 1, mode: 'type', hint: true, prefer: 'any', points: 85 },
  c1: { maxGaps: 10, every: 1, perLine: 1, mode: 'type', hint: false, prefer: 'rare', points: 100 },
  c2: { maxGaps: 12, every: 1, perLine: 2, mode: 'type', hint: false, prefer: 'rare', points: 120 },
};
