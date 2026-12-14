/**
 * Ranked tiers shown in the app (the server only keeps the Elo rating).
 * Everyone starts a season at 1000 (or halfway between their last rating and 1000).
 * Each tier is 150 points wide with 3 divisions (III → II → I) of 50 points.
 */
export interface Tier {
  id: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'master';
  name: string;
  emoji: string;
  /** Lowest rating of the tier. */
  min: number;
}

export const TIERS: Tier[] = [
  { id: 'bronze', name: 'Bronze', emoji: '🥉', min: 0 },
  { id: 'silver', name: 'Silver', emoji: '🥈', min: 1100 },
  { id: 'gold', name: 'Gold', emoji: '🥇', min: 1250 },
  { id: 'platinum', name: 'Platinum', emoji: '💠', min: 1400 },
  { id: 'diamond', name: 'Diamond', emoji: '💎', min: 1550 },
  { id: 'master', name: 'Master', emoji: '👑', min: 1700 },
];

/** Games before your tier is shown (your rating moves faster during placement). */
export const PLACEMENT_GAMES = 5;

export interface Rank {
  tier: Tier;
  /** 'III' | 'II' | 'I' (Master has none). */
  division: string;
  label: string;
  /** 0–100: progress to the next division. */
  progress: number;
  /** Rating needed for the next division/tier (null at Master). */
  next: number | null;
}

export function rankFor(rating: number): Rank {
  const tier = [...TIERS].reverse().find((t) => rating >= t.min) ?? TIERS[0]!;
  if (tier.id === 'master') return { tier, division: '', label: `${tier.emoji} ${tier.name}`, progress: 100, next: null };
  // Bronze starts at 950 for the divisions (below that it's still Bronze III).
  const base = tier.id === 'bronze' ? 950 : tier.min;
  const step = Math.max(0, Math.min(2, Math.floor((rating - base) / 50)));
  const division = ['III', 'II', 'I'][step]!;
  const from = base + step * 50;
  const next = from + 50;
  const progress = Math.max(0, Math.min(100, Math.round(((rating - from) / 50) * 100)));
  return { tier, division, label: `${tier.emoji} ${tier.name} ${division}`, progress, next };
}

export function isPlacement(games: number): boolean {
  return games < PLACEMENT_GAMES;
}
