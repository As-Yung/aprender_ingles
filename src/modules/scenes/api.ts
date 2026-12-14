import type { SupabaseClient } from '@supabase/supabase-js';
import { SongApiError, useOnlineClient, useSongRun } from '../songs/api';
import type { LevelId } from '../../content/types';
import type { SceneGenre } from './difficulty';

/**
 * Server side of Scene Practice (supabase/migrations/20261216000000_scene_practice.sql).
 * Same scoring engine as Sing & Learn: the server scores each answer and keeps the
 * leaderboards by genre and English level.
 */
export interface SceneBoardRow {
  rank: number;
  username: string;
  score: number;
  scenes: number;
  accuracy: number;
  is_me: boolean;
}

export interface SceneBest {
  scene: string;
  level: LevelId;
  score: number;
  correct: number;
  answered: number;
}

async function rpc<T>(c: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await c.rpc(fn, args);
  if (error) throw new SongApiError(['not_authenticated', 'invalid_level', 'invalid_genre'].find((k) => error.message?.includes(k)) ?? 'unknown');
  return data as T;
}

export const sceneLeaderboard = (c: SupabaseClient, genre: SceneGenre | 'all', level: LevelId) =>
  rpc<SceneBoardRow[]>(c, 'scene_leaderboard', { p_genre: genre, p_level: level, p_limit: 20 });
export const sceneMyBests = (c: SupabaseClient) => rpc<SceneBest[]>(c, 'scene_my_bests', {});

export const useSceneRun = () => useSongRun('scene');
export { SongApiError, useOnlineClient };
