import type { SupabaseClient } from '@supabase/supabase-js';
import { SCENE_GENRES } from '../scenes/difficulty';
import { GENRES } from '../songs/difficulty';
import { BIO_PROBLEM_TEXT, type BioProblem } from './moderation';

/**
 * Player profiles (supabase/migrations/20261221000000_public_profiles.sql).
 * The server only returns safe public fields: never emails or account data.
 */
export const BANNERS = ['ocean', 'sunset', 'forest', 'grape', 'candy', 'night', 'gold', 'mint'] as const;
export type Banner = (typeof BANNERS)[number];

export const GOALS = [
  { id: 'work', icon: '💼', label: 'For work', es: 'Para el trabajo' },
  { id: 'tech', icon: '💻', label: 'Tech & IoT', es: 'Tecnología e IoT' },
  { id: 'travel', icon: '✈️', label: 'To travel', es: 'Para viajar' },
  { id: 'music', icon: '🎵', label: 'To understand songs', es: 'Para entender canciones' },
  { id: 'movies', icon: '🎬', label: 'Movies without subtitles', es: 'Películas sin subtítulos' },
  { id: 'exams', icon: '📝', label: 'For an exam', es: 'Para un examen' },
  { id: 'friends', icon: '🤝', label: 'To make friends', es: 'Para hacer amigos' },
  { id: 'fun', icon: '🎉', label: 'Just for fun', es: 'Por diversión' },
] as const;
export type Goal = (typeof GOALS)[number]['id'];

/** Songs + scenes genres a player can pick as favourites (max 3). */
export const PROFILE_GENRES = [
  ...GENRES.map((g) => ({ id: g.id as string, label: g.label, emoji: g.emoji, kind: 'song' as const })),
  ...SCENE_GENRES.map((g) => ({ id: g.id as string, label: g.label, emoji: g.emoji, kind: 'scene' as const })),
];
export const genreInfo = (id: string) => PROFILE_GENRES.find((g) => g.id === id);
export const MAX_GENRES = 3;
export const MAX_SHOWCASE = 6;

export interface MyProfileSettings {
  username: string;
  bio: string;
  banner: Banner;
  goal: Goal | null;
  genres: string[];
  showcase: string[];
  private: boolean;
}

export interface PvpModeStats {
  mode: 'song' | 'scene';
  rating: number;
  peak: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface RecentMatch {
  mode: 'song' | 'scene';
  item: string;
  at: string;
  opponent: string;
  result: 'win' | 'loss' | 'draw';
  delta: number | null;
}

export interface PublicProfile {
  username: string;
  is_me: boolean;
  private: boolean;
  bio?: string;
  banner?: Banner;
  goal?: Goal | null;
  genres?: string[];
  showcase?: string[];
  level?: number;
  xp?: number;
  frame?: string | null;
  title?: string | null;
  streak?: number;
  lessons?: number;
  stickers?: number;
  achievements?: { id: string; tier: number }[];
  pvp?: PvpModeStats[];
  season?: string;
  top_genres?: string[];
  recent?: { songs: number; scenes: number; arcade: number; duel_wins: number; xp_week: number; accuracy: number | null };
  matches?: RecentMatch[];
}

const ERRORS: Record<string, string> = {
  not_authenticated: 'Your session expired. Please sign in again.',
  too_fast: 'Saved a moment ago. Wait a second and try again.',
  invalid_banner: 'Pick one of the banner colours.',
  invalid_goal: 'Pick one of the goals.',
  invalid_genres: `Pick up to ${MAX_GENRES} genres.`,
  invalid_showcase: `Pick up to ${MAX_SHOWCASE} stickers.`,
  not_owned: 'You can only show stickers you own.',
  ...Object.fromEntries(Object.entries(BIO_PROBLEM_TEXT).map(([k, v]) => [k, v.en])),
};

export class ProfileError extends Error {
  constructor(readonly code: string) {
    super(ERRORS[code] ?? 'Could not reach the server. Try again.');
  }
}

async function rpc<T>(c: SupabaseClient, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await c.rpc(fn, args);
  if (error) throw new ProfileError(Object.keys(ERRORS).find((k) => error.message?.includes(k)) ?? 'unknown');
  return data as T;
}

export const getProfile = (c: SupabaseClient, username: string) => rpc<PublicProfile | null>(c, 'profile_get', { p_username: username });
export const getMySettings = (c: SupabaseClient) => rpc<MyProfileSettings>(c, 'profile_me');
export const saveMySettings = (c: SupabaseClient, s: Omit<MyProfileSettings, 'username'>) =>
  rpc<MyProfileSettings>(c, 'profile_update', {
    p_bio: s.bio,
    p_banner: s.banner,
    p_goal: s.goal,
    p_genres: s.genres,
    p_showcase: s.showcase,
    p_private: s.private,
  });

export type { BioProblem };

/** Link to a player's profile (usernames are lowercase letters, numbers, . _ -). */
export const profilePath = (username: string) => `/perfil/${encodeURIComponent(username)}`;
