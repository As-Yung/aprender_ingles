import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { useMemo, useRef } from 'react';
import type { LevelId } from '../../content/types';
import type { SongRun } from '../songs/api';

/**
 * Ranked PvP for songs and scenes (supabase/migrations/20261218000000_pvp_ranked.sql).
 * Tables are read-only for clients: queue, answers, results and ratings all go through
 * server RPCs that check the 2FA session.
 */
export type PvpMode = 'song' | 'scene';

export interface PvpMatch {
  id: string;
  mode: PvpMode;
  item: string;
  genre: string;
  level: LevelId;
  difficulty: number;
  duration_s: number;
  points: number;
  max_gaps: number;
  seed: number;
  season: string;
  p1: string;
  p2: string;
  p1_name: string;
  p2_name: string;
  p1_rating: number;
  p2_rating: number;
  p1_gaps: number | null;
  p2_gaps: number | null;
  p1_score: number;
  p2_score: number;
  p1_answered: number;
  p2_answered: number;
  p1_correct: number;
  p2_correct: number;
  p1_streak: number;
  p2_streak: number;
  p1_best: number;
  p2_best: number;
  p1_last: string;
  p2_last: string;
  p1_done: boolean;
  p2_done: boolean;
  status: 'active' | 'finished';
  winner: string | null;
  finish_reason: 'score' | 'forfeit' | 'abandon' | 'timeout' | null;
  p1_delta: number | null;
  p2_delta: number | null;
  created_at: string;
  deadline: string;
  finished_at: string | null;
}

export interface PvpEmote {
  id: number;
  match_id: string;
  sender: string;
  emote: string;
  created_at: string;
}

export interface PvpBoardRow {
  rank: number;
  username: string;
  rating: number;
  peak: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  is_me: boolean;
}

export interface PvpStats {
  season: string;
  rating: number;
  peak: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  win_streak: number;
  rank: number | null;
  players: number;
}

export interface QueueCount {
  mode: PvpMode;
  level: LevelId;
  players: number;
}

/** One side of a match, seen from the player `me`. */
export interface Side {
  id: string;
  name: string;
  rating: number;
  gaps: number | null;
  score: number;
  answered: number;
  correct: number;
  streak: number;
  best: number;
  last: string;
  done: boolean;
  delta: number | null;
}

export function sides(m: PvpMatch, me: string): { me: Side; rival: Side } {
  const side = (n: 1 | 2): Side => ({
    id: n === 1 ? m.p1 : m.p2,
    name: n === 1 ? m.p1_name : m.p2_name,
    rating: n === 1 ? m.p1_rating : m.p2_rating,
    gaps: n === 1 ? m.p1_gaps : m.p2_gaps,
    score: n === 1 ? m.p1_score : m.p2_score,
    answered: n === 1 ? m.p1_answered : m.p2_answered,
    correct: n === 1 ? m.p1_correct : m.p2_correct,
    streak: n === 1 ? m.p1_streak : m.p2_streak,
    best: n === 1 ? m.p1_best : m.p2_best,
    last: n === 1 ? m.p1_last : m.p2_last,
    done: n === 1 ? m.p1_done : m.p2_done,
    delta: n === 1 ? m.p1_delta : m.p2_delta,
  });
  return m.p1 === me ? { me: side(1), rival: side(2) } : { me: side(2), rival: side(1) };
}

const ERRORS: Record<string, string> = {
  not_authenticated: 'Your session expired. Please sign in again.',
  invalid_mode: 'Unknown game mode.',
  invalid_level: 'Unknown level.',
  invalid_genre: 'Unknown genre.',
  invalid_gaps: 'This exercise does not match the match rules. Reload the page.',
  invalid_emote: 'You can’t send that sticker.',
  rate_limited: 'Too many matches in a short time. Take a short break!',
  not_queued: 'You are no longer searching.',
  not_found: 'That match no longer exists.',
  not_active: 'That match is already over.',
  not_ready: 'Press “Start the battle” first.',
  out_of_order: 'The match got out of sync.',
  too_fast: 'Slow down a little 🙂',
};

export class PvpError extends Error {
  constructor(readonly code: string) {
    super(ERRORS[code] ?? 'Could not reach the server. Try again.');
  }
}

async function rpc<T>(c: SupabaseClient, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await c.rpc(fn, args);
  if (error) throw new PvpError(Object.keys(ERRORS).find((k) => error.message?.includes(k)) ?? 'unknown');
  return data as T;
}

/** RPCs returning a composite give `{ id: null, … }` when there is nothing. */
const orNull = (m: PvpMatch | null): PvpMatch | null => (m && m.id ? m : null);

export const queueJoin = async (c: SupabaseClient, mode: PvpMode, level: LevelId, genre: string) =>
  orNull(await rpc<PvpMatch | null>(c, 'pvp_queue_join', { p_mode: mode, p_level: level, p_genre: genre }));
export const queuePoll = async (c: SupabaseClient) => orNull(await rpc<PvpMatch | null>(c, 'pvp_queue_poll'));
export const queueLeave = (c: SupabaseClient) => rpc<null>(c, 'pvp_queue_leave');
export const queueCounts = (c: SupabaseClient) => rpc<QueueCount[]>(c, 'pvp_queue_counts');
export const matchReady = (c: SupabaseClient, id: string, gaps: number) => rpc<PvpMatch>(c, 'pvp_ready', { p_match: id, p_gaps: gaps });
export const matchAnswer = (c: SupabaseClient, id: string, q: number, ok: boolean) =>
  rpc<PvpMatch>(c, 'pvp_answer', { p_match: id, p_q: q, p_correct: ok });
export const matchFinish = (c: SupabaseClient, id: string) => rpc<PvpMatch>(c, 'pvp_finish', { p_match: id });
export const matchSync = (c: SupabaseClient, id: string) => rpc<PvpMatch>(c, 'pvp_sync', { p_match: id });
export const matchForfeit = (c: SupabaseClient, id: string) => rpc<PvpMatch>(c, 'pvp_forfeit', { p_match: id });
export const sendEmote = (c: SupabaseClient, id: string, emote: string) => rpc<PvpEmote>(c, 'pvp_send_emote', { p_match: id, p_emote: emote });
export const leaderboard = (c: SupabaseClient, mode: PvpMode) => rpc<PvpBoardRow[]>(c, 'pvp_leaderboard', { p_mode: mode, p_limit: 50 });
export const myStats = async (c: SupabaseClient, mode: PvpMode) => (await rpc<PvpStats[]>(c, 'pvp_my_stats', { p_mode: mode }))[0] ?? null;
export const myMatches = (c: SupabaseClient, mode: PvpMode) => rpc<PvpMatch[]>(c, 'pvp_my_matches', { p_mode: mode, p_limit: 10 });

/** Live updates of one match (scores, done, result) and its emotes. RLS: only the two players. */
export function watchMatch(c: SupabaseClient, id: string, onMatch: (m: PvpMatch) => void, onEmote: (e: PvpEmote) => void): RealtimeChannel {
  return c
    .channel(`pvp-match-${id}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pvp_matches', filter: `id=eq.${id}` }, (p) => onMatch(p.new as PvpMatch))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pvp_emotes', filter: `match_id=eq.${id}` }, (p) => onEmote(p.new as PvpEmote))
    .subscribe();
}

/** Emotes received while realtime was down (fallback). */
export async function emotesSince(c: SupabaseClient, id: string, afterId: number): Promise<PvpEmote[]> {
  const { data, error } = await c.from('pvp_emotes').select('*').eq('match_id', id).gt('id', afterId).order('id').limit(30);
  if (error) return [];
  return (data ?? []) as PvpEmote[];
}

/**
 * A run object with the same shape as useSongRun(), so the song/scene player can be one side
 * of a match without knowing about PvP: start → ready (gap count), answer → pvp_answer, finish → pvp_finish.
 */
export function useMatchRun(c: SupabaseClient, id: string, onMatch: (m: PvpMatch) => void) {
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const cb = useRef(onMatch);
  cb.current = onMatch;
  return useMemo(() => {
    const enqueue = (f: () => Promise<PvpMatch | null>): Promise<SongRun | null> => {
      const p = queue.current.then(f).then(
        (m) => {
          if (m) cb.current(m);
          return null;
        },
        () => null,
      );
      queue.current = p;
      return p;
    };
    return {
      online: true,
      start: (_item: string, _level: LevelId, gaps: number) => enqueue(() => matchReady(c, id, gaps)),
      answer: (q: number, ok: boolean) =>
        enqueue(async () => {
          try {
            return await matchAnswer(c, id, q, ok);
          } catch (e) {
            if (e instanceof PvpError && e.code === 'too_fast') {
              await new Promise((r) => setTimeout(r, 800));
              return matchAnswer(c, id, q, ok);
            }
            throw e;
          }
        }),
      finish: () => enqueue(() => matchFinish(c, id)),
    };
  }, [c, id]);
}

/** Unlocked stickers (rewards system): the server checks you play this match and own the sticker. */
export const sendSticker = (c: SupabaseClient, id: string, sticker: string) => rpc<null>(c, 'pvp_send_sticker', { p_match: id, p_sticker: sticker });
