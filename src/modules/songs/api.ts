import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useMemo, useRef } from 'react';
import type { LevelId } from '../../content/types';
import { useOnlineClient } from '../arcade/api';
import type { Genre } from './difficulty';
import { refreshRewards } from '../rewards/events';

/**
 * Server side of song practice (supabase/migrations/20261214000000_song_practice.sql):
 * the server scores every answer and keeps the leaderboards by genre and level.
 */
export interface SongRun {
  id: string;
  song: string;
  level: LevelId;
  gaps: number;
  score: number;
  answered: number;
  correct: number;
  streak: number;
  best_streak: number;
  status: 'active' | 'finished' | 'expired';
  ranked: boolean;
}

export interface SongBoardRow {
  rank: number;
  username: string;
  score: number;
  songs: number;
  accuracy: number;
  is_me: boolean;
}

export interface SongBest {
  song: string;
  level: LevelId;
  score: number;
  correct: number;
  answered: number;
}

const ERRORS: Record<string, string> = {
  not_authenticated: 'Your session expired. Please sign in again.',
  invalid_song: 'This song is not in the ranked catalogue.',
  invalid_scene: 'This scene is not in the ranked catalogue.',
  invalid_level: 'Unknown level.',
  invalid_genre: 'Unknown genre.',
  invalid_gaps: 'Too many gaps for this level.',
  rate_limited: 'Too many songs in a short time. Take a short break!',
  not_found: 'That run no longer exists.',
  not_active: 'That run is already over.',
  out_of_order: 'The exercise got out of sync.',
  too_fast: 'Slow down a little 🙂',
};

export class SongApiError extends Error {
  constructor(readonly code: string) {
    super(ERRORS[code] ?? 'Could not reach the server. Try again.');
  }
}

async function rpc<T>(c: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await c.rpc(fn, args);
  if (error) throw new SongApiError(Object.keys(ERRORS).find((k) => error.message?.includes(k)) ?? 'unknown');
  return data as T;
}

export const songLeaderboard = (c: SupabaseClient, genre: Genre | 'all', level: LevelId) =>
  rpc<SongBoardRow[]>(c, 'song_leaderboard', { p_genre: genre, p_level: level, p_limit: 20 });
export const songMyBests = (c: SupabaseClient) => rpc<SongBest[]>(c, 'song_my_bests', {});

export { useOnlineClient };

/**
 * Keeps a scored run on the server (best-effort: offline the exercise still works, unranked).
 * `kind` picks the RPC family: song_run_* (Sing & Learn) or scene_run_* (Scene Practice).
 */
export function useSongRun(kind: 'song' | 'scene' = 'song') {
  const client = useOnlineClient();
  const run = useRef<SongRun | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const start = useCallback(
    (song: string, level: LevelId, gaps: number): Promise<SongRun | null> => {
      run.current = null;
      if (!client) {
        queue.current = Promise.resolve();
        return Promise.resolve(null);
      }
      // Answers given while the run is still starting wait for it (same queue).
      const p = rpc<SongRun>(client, `${kind}_run_start`, { [`p_${kind}`]: song, p_level: level, p_gaps: gaps }).then(
        (r) => (run.current = r),
        () => (run.current = null),
      );
      queue.current = p;
      return p;
    },
    [client, kind],
  );

  const answer = useCallback(
    (q: number, correct: boolean): Promise<SongRun | null> => {
      const p = queue.current.then(async () => {
        const r = run.current;
        if (!client || !r || r.status !== 'active') return r;
        const send = () => rpc<SongRun>(client, `${kind}_run_answer`, { p_run: r.id, p_q: q, p_correct: correct });
        try {
          run.current = await send();
        } catch (e) {
          if (e instanceof SongApiError && e.code === 'too_fast') {
            await new Promise((res) => setTimeout(res, 800));
            try {
              run.current = await send();
            } catch {
              /* keep playing unranked */
            }
          }
        }
        return run.current;
      });
      queue.current = p.catch(() => undefined);
      return p;
    },
    [client, kind],
  );

  const finish = useCallback(async (): Promise<SongRun | null> => {
    await queue.current;
    const r = run.current;
    if (!client || !r) return r;
    try {
      run.current = await rpc<SongRun>(client, `${kind}_run_finish`, { p_run: r.id });
      refreshRewards();
    } catch {
      /* ignore */
    }
    return run.current;
  }, [client, kind]);

  return useMemo(() => ({ start, answer, finish, online: !!client }), [start, answer, finish, client]);
}
