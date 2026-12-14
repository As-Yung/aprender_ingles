import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Server side of the rewards (supabase/migrations/20261217100000_rewards.sql).
 * The browser never decides what it earns: it only reads, opens chests, buys and equips.
 */
export interface RewardProfile {
  xp: number;
  level: number;
  level_xp: number;
  next_xp: number;
  coins: number;
  chests: number;
  freezes: number;
  frame: string | null;
  title: string | null;
}

export interface RewardEvent {
  id: number;
  source: string;
  ref: string;
  xp: number;
  coins: number;
  chests: number;
  detail: Record<string, unknown>;
  created_at: string;
}

export interface RewardState {
  profile: RewardProfile;
  day: string;
  inventory: string[];
  achievements: { id: string; tier: number; count: number }[];
  quests: { id: string; target: number; progress: number; done: boolean }[];
  daily_chest: boolean;
}

export interface ChestResult {
  item: string | null;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  coins: number;
  bonus: number;
  profile: RewardProfile;
}

export interface LeagueRow {
  rank: number;
  username: string;
  xp: number;
  level: number;
  title: string | null;
  frame: string | null;
  is_me: boolean;
}

export interface PvpSticker {
  id: number;
  match_kind: string;
  match_id: string;
  sender: string;
  sticker: string;
  created_at: string;
}

const ERRORS: Record<string, string> = {
  not_authenticated: 'Your session expired. Please sign in again.',
  no_chest: 'You have no chests to open.',
  not_for_sale: 'That item is not for sale.',
  not_enough_coins: 'Not enough coins yet. Keep learning to earn more!',
  already_owned: 'You already have it.',
  max_freezes: 'You can hold up to 2 streak freezes.',
  not_owned: 'You don’t have that item yet.',
  invalid_slot: 'Unknown slot.',
  too_fast: 'Slow down a little 🙂',
  too_many: 'That’s enough stickers for this match 😄',
  not_active: 'The match is over.',
  not_found: 'That match no longer exists.',
};

export class RewardError extends Error {
  constructor(readonly code: string) {
    super(ERRORS[code] ?? 'Could not reach the server. Try again.');
  }
}

async function rpc<T>(c: SupabaseClient, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await c.rpc(fn, args);
  if (error) throw new RewardError(Object.keys(ERRORS).find((k) => error.message?.includes(k)) ?? 'unknown');
  return data as T;
}

export const rewardPull = (c: SupabaseClient) => rpc<{ profile: RewardProfile; events: RewardEvent[] }>(c, 'reward_pull');
export const rewardState = (c: SupabaseClient) => rpc<RewardState>(c, 'reward_state');
export const rewardActivity = (c: SupabaseClient, kind: ActivityKind, ref: string) =>
  rpc<{ granted: boolean; reason: string | null }>(c, 'reward_activity', { p_kind: kind, p_ref: ref });
export const openChest = (c: SupabaseClient) => rpc<ChestResult>(c, 'reward_open_chest');
export const buyItem = (c: SupabaseClient, item: string) => rpc<{ item: string; profile: RewardProfile }>(c, 'reward_buy', { p_item: item });
export const equipItem = (c: SupabaseClient, slot: 'frame' | 'title', item: string | null) =>
  rpc<RewardProfile>(c, 'reward_equip', { p_slot: slot, p_item: item });
export const xpLeague = (c: SupabaseClient, period: 'week' | 'all') => rpc<LeagueRow[]>(c, 'reward_xp_league', { p_period: period, p_limit: 30 });
export const rewardCosmetics = (c: SupabaseClient, users: string[]) =>
  rpc<{ user_id: string; level: number; title: string | null; frame: string | null }[]>(c, 'reward_cosmetics', { p_users: users });
/** Uses a streak freeze for a missed day (YYYY-MM-DD, Colombia time). For the day-streak logic. */
export const spendStreakFreeze = (c: SupabaseClient, day: string) => rpc<boolean>(c, 'reward_use_streak_freeze', { p_day: day });
/** Stickers in vocab / arcade duels. */
export const duelSendSticker = (c: SupabaseClient, duel: string, sticker: string) =>
  rpc<PvpSticker>(c, 'duel_send_sticker', { p_duel: duel, p_sticker: sticker });

export async function myItems(c: SupabaseClient): Promise<string[]> {
  const { data, error } = await c.from('reward_inventory').select('item_id');
  if (error) throw new RewardError('unknown');
  return (data ?? []).map((r: { item_id: string }) => r.item_id);
}

export type ActivityKind = 'lesson' | 'review' | 'game';
