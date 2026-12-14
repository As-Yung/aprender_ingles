/**
 * Rewards catalog (same ids as supabase/migrations/20261217100000_rewards.sql; a test checks it).
 * All art is original: a small robot mascot ("Bitsy") and simple shapes drawn in SVG.
 *
 * What a learner can earn (nothing here gives an advantage in games: no pay-to-win):
 *   ⭐ XP and levels      every activity · each level gives a chest and some coins
 *   🪙 Coins              spent in the shop on cosmetics and streak freezes
 *   🎁 Chests             level-ups, daily quests, gold achievements · contain stickers, frames, coins
 *   😀 Stickers           collectible, sent to the rival in online duels
 *   🖼️ Avatar frames      shown around your avatar and in the XP league
 *   🏷️ Titles             shown under your name
 *   🏅 Achievements       bronze / silver / gold, each tier with rewards
 *   📋 Daily quests       3 per day; all three = daily chest
 *   🧊 Streak freezes     save your day streak if you miss a day
 *   🏆 Weekly XP league   ranking that restarts every Monday
 */

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type ItemKind = 'sticker' | 'frame' | 'title' | 'consumable';

export type BotEyes = 'happy' | 'star' | 'x' | 'wink' | 'spiral' | 'dots';
export type BotMouth = 'smile' | 'grin' | 'o' | 'open';
export type BotAcc = 'wave' | 'sweat' | 'tears' | 'boom' | 'crown' | 'sparkles';

export interface StickerArt {
  caption: string;
  /** Background gradient (2 colors). */
  bg: [string, string];
  bot?: { eyes: BotEyes; mouth: BotMouth; acc?: BotAcc; color?: string };
  emoji?: string;
  code?: string;
}

export interface RewardItem {
  id: string;
  kind: ItemKind;
  rarity: Rarity;
  name: string;
  es: string;
  /** Coins. Undefined = not sold in the shop. */
  price?: number;
  inChest?: boolean;
  unlockLevel?: number;
  art?: StickerArt;
}

const sticker = (
  id: string,
  rarity: Rarity,
  name: string,
  es: string,
  art: StickerArt,
  price?: number,
  inChest = true,
): RewardItem => ({ id, kind: 'sticker', rarity, name, es, art, price, inChest });

export const ITEMS: RewardItem[] = [
  // Stickers · common (shop 60, chests)
  sticker('hello', 'common', 'Hello!', '¡Hola!', { caption: 'Hello!', bg: ['#38bdf8', '#0ea5e9'], bot: { eyes: 'happy', mouth: 'smile', acc: 'wave' } }, 60),
  sticker('gg', 'common', 'GG', 'Buena partida', { caption: 'GG', bg: ['#4ade80', '#16a34a'], emoji: '🤝' }, 60),
  sticker('nice', 'common', 'Nice!', '¡Bien!', { caption: 'Nice!', bg: ['#c084fc', '#9333ea'], bot: { eyes: 'star', mouth: 'grin' } }, 60),
  sticker('oops', 'common', 'Oops!', '¡Uy!', { caption: 'Oops!', bg: ['#fdba74', '#ea580c'], bot: { eyes: 'x', mouth: 'o', acc: 'sweat' } }, 60),
  sticker('thanks', 'common', 'Thanks!', '¡Gracias!', { caption: 'Thanks!', bg: ['#fde047', '#eab308'], emoji: '💛' }, 60),
  sticker('brb', 'common', 'BRB', 'Ya vuelvo', { caption: 'BRB', bg: ['#d6a36b', '#92400e'], emoji: '☕' }, 60),
  sticker('lol', 'common', 'LOL', 'Jajaja', { caption: 'LOL', bg: ['#f9a8d4', '#db2777'], bot: { eyes: 'happy', mouth: 'open', acc: 'tears' } }, 60),
  sticker('thinking', 'common', 'Hmm…', 'Mmm…', { caption: 'Hmm…', bg: ['#94a3b8', '#475569'], emoji: '🤔' }, 60),
  sticker('good-luck', 'common', 'Good luck!', '¡Suerte!', { caption: 'Good luck!', bg: ['#86efac', '#15803d'], emoji: '🍀' }, 60),
  sticker('lets-go', 'common', "Let's go!", '¡Vamos!', { caption: "Let's go!", bg: ['#fca5a5', '#dc2626'], emoji: '💪' }, 60),
  // Stickers · rare (shop 150, chests)
  sticker('on-fire', 'rare', 'On fire!', '¡Imparable!', { caption: 'On fire!', bg: ['#fb923c', '#b91c1c'], emoji: '🔥' }, 150),
  sticker('mind-blown', 'rare', 'Mind blown', 'Me explotó la cabeza', { caption: 'Mind blown', bg: ['#a5b4fc', '#4338ca'], bot: { eyes: 'spiral', mouth: 'o', acc: 'boom' } }, 150),
  sticker('bug-squashed', 'rare', 'Bug squashed!', '¡Bug aplastado!', { caption: 'Bug squashed!', bg: ['#bef264', '#4d7c0f'], emoji: '🐛' }, 150),
  sticker('hello-world', 'rare', 'Hello, World!', '¡Hola, mundo!', { caption: 'Hello, World!', bg: ['#334155', '#0f172a'], code: '</>' }, 150),
  sticker('low-battery', 'rare', 'Low battery', 'Batería baja', { caption: 'Low battery', bg: ['#cbd5e1', '#64748b'], emoji: '🪫' }, 150),
  sticker('wifi-love', 'rare', 'Good vibes', 'Buena onda', { caption: 'Good vibes', bg: ['#5eead4', '#0f766e'], emoji: '📶' }, 150),
  sticker('rematch', 'rare', 'Rematch?', '¿Revancha?', { caption: 'Rematch?', bg: ['#fcd34d', '#b45309'], emoji: '⚔️' }, 150),
  sticker('wink-bot', 'rare', 'Too easy', 'Muy fácil', { caption: 'Too easy', bg: ['#67e8f9', '#0e7490'], bot: { eyes: 'wink', mouth: 'smile' } }, 150),
  // Stickers · epic & legendary (chests only)
  sticker('level-up', 'epic', 'Level up!', '¡Subí de nivel!', { caption: 'Level up!', bg: ['#e879f9', '#7e22ce'], emoji: '⬆️' }),
  sticker('sudo-win', 'epic', 'sudo win', 'sudo ganar', { caption: 'sudo win', bg: ['#22c55e', '#052e16'], code: '$_' }),
  sticker('error-404', 'epic', 'Answer not found', 'Respuesta no encontrada', { caption: 'Answer not found', bg: ['#f87171', '#7f1d1d'], code: '404' }),
  sticker('rocket-launch', 'epic', 'To the moon', 'A la luna', { caption: 'To the moon', bg: ['#818cf8', '#1e1b4b'], emoji: '🚀' }),
  sticker('crown-bot', 'epic', 'Boss', 'Jefe', { caption: 'Boss', bg: ['#fbbf24', '#9a3412'], bot: { eyes: 'happy', mouth: 'grin', acc: 'crown' } }),
  sticker('golden-bot', 'legendary', 'Legend', 'Leyenda', { caption: 'Legend', bg: ['#fde68a', '#b45309'], bot: { eyes: 'star', mouth: 'grin', acc: 'sparkles', color: '#facc15' } }),
  sticker('galaxy-brain', 'legendary', 'Galaxy brain', 'Cerebro galáctico', { caption: 'Galaxy brain', bg: ['#c026d3', '#020617'], emoji: '🧠' }),
  sticker('rainbow-gg', 'legendary', 'Good game!', '¡Buena partida!', { caption: 'Good game!', bg: ['#f472b6', '#22d3ee'], code: 'GG' }),
  // Stickers · achievement exclusives (gold tier)
  sticker('ach-book-worm', 'epic', 'Book worm', 'Ratón de biblioteca', { caption: 'Book worm', bg: ['#93c5fd', '#1d4ed8'], emoji: '📚' }, undefined, false),
  sticker('ach-bug-hunter', 'epic', 'Bug hunter', 'Cazador de bugs', { caption: 'Bug hunter', bg: ['#86efac', '#166534'], emoji: '🪲' }, undefined, false),
  sticker('ach-mic-drop', 'epic', 'Mic drop', 'Soltar el micro', { caption: 'Mic drop', bg: ['#f0abfc', '#86198f'], emoji: '🎤' }, undefined, false),
  sticker('ach-director', 'epic', "That's a wrap!", '¡Corten!', { caption: "That's a wrap!", bg: ['#fda4af', '#9f1239'], emoji: '🎬' }, undefined, false),
  sticker('ach-arcade-ace', 'epic', 'High score!', '¡Récord!', { caption: 'High score!', bg: ['#a78bfa', '#4c1d95'], emoji: '🕹️' }, undefined, false),
  sticker('ach-duel-champ', 'epic', 'Champion', 'Campeón', { caption: 'Champion', bg: ['#fcd34d', '#a16207'], emoji: '🏆' }, undefined, false),
  sticker('ach-flawless', 'epic', 'Flawless', 'Impecable', { caption: 'Flawless', bg: ['#a5f3fc', '#0369a1'], emoji: '💎' }, undefined, false),
  sticker('ach-quest-master', 'epic', 'Quest master', 'Maestro de misiones', { caption: 'Quest master', bg: ['#fdba74', '#7c2d12'], emoji: '🗺️' }, undefined, false),
  sticker('ach-boss-slayer', 'epic', 'Boss slayer', 'Cazajefes', { caption: 'Boss slayer', bg: ['#cbd5e1', '#334155'], emoji: '🛡️' }, undefined, false),
  // Avatar frames
  { id: 'frame-wood', kind: 'frame', rarity: 'common', name: 'Wood', es: 'Madera', price: 100 },
  { id: 'frame-neon', kind: 'frame', rarity: 'rare', name: 'Neon', es: 'Neón', price: 250 },
  { id: 'frame-circuit', kind: 'frame', rarity: 'rare', name: 'Circuit board', es: 'Placa de circuito', unlockLevel: 5 },
  { id: 'frame-gold', kind: 'frame', rarity: 'epic', name: 'Gold', es: 'Oro', unlockLevel: 10 },
  { id: 'frame-fire', kind: 'frame', rarity: 'epic', name: 'Fire', es: 'Fuego', price: 600 },
  { id: 'frame-galaxy', kind: 'frame', rarity: 'epic', name: 'Galaxy', es: 'Galaxia', inChest: true },
  { id: 'frame-aurora', kind: 'frame', rarity: 'legendary', name: 'Aurora', es: 'Aurora', inChest: true },
  { id: 'frame-legend', kind: 'frame', rarity: 'legendary', name: 'Legend', es: 'Leyenda', unlockLevel: 25 },
  // Titles
  { id: 'title-rookie', kind: 'title', rarity: 'common', name: 'Rookie', es: 'Novato', unlockLevel: 2 },
  { id: 'title-explorer', kind: 'title', rarity: 'common', name: 'Explorer', es: 'Explorador', unlockLevel: 5 },
  { id: 'title-pro', kind: 'title', rarity: 'rare', name: 'Pro', es: 'Pro', unlockLevel: 10 },
  { id: 'title-master', kind: 'title', rarity: 'epic', name: 'Master', es: 'Maestro', unlockLevel: 20 },
  { id: 'title-legend', kind: 'title', rarity: 'legendary', name: 'Legend', es: 'Leyenda', unlockLevel: 30 },
  { id: 'title-word-nerd', kind: 'title', rarity: 'common', name: 'Word Nerd', es: 'Fan de las palabras', price: 150 },
  { id: 'title-coffee-powered', kind: 'title', rarity: 'common', name: 'Coffee-Powered', es: 'Funciona con café', price: 150 },
  { id: 'title-night-coder', kind: 'title', rarity: 'rare', name: 'Night Coder', es: 'Programador nocturno', price: 200 },
  { id: 'title-iot-whisperer', kind: 'title', rarity: 'rare', name: 'IoT Whisperer', es: 'Susurrador de IoT', price: 300 },
  { id: 'title-scholar', kind: 'title', rarity: 'rare', name: 'Scholar', es: 'Erudito' },
  { id: 'title-bug-hunter', kind: 'title', rarity: 'rare', name: 'Bug Hunter', es: 'Cazador de bugs' },
  { id: 'title-karaoke-star', kind: 'title', rarity: 'rare', name: 'Karaoke Star', es: 'Estrella del karaoke' },
  { id: 'title-movie-buff', kind: 'title', rarity: 'rare', name: 'Movie Buff', es: 'Cinéfilo' },
  { id: 'title-arcade-ace', kind: 'title', rarity: 'rare', name: 'Arcade Ace', es: 'As del arcade' },
  { id: 'title-duelist', kind: 'title', rarity: 'rare', name: 'Duelist', es: 'Duelista' },
  { id: 'title-perfectionist', kind: 'title', rarity: 'rare', name: 'Perfectionist', es: 'Perfeccionista' },
  { id: 'title-quester', kind: 'title', rarity: 'rare', name: 'Quester', es: 'Aventurero' },
  { id: 'title-boss-slayer', kind: 'title', rarity: 'rare', name: 'Boss Slayer', es: 'Cazajefes' },
  // Consumables
  { id: 'streak-freeze', kind: 'consumable', rarity: 'common', name: 'Streak freeze', es: 'Protector de racha', price: 120 },
];

export const ITEM_BY_ID: Record<string, RewardItem> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const STICKERS = ITEMS.filter((i) => i.kind === 'sticker');
export const STARTER_STICKERS = ['hello', 'gg', 'nice', 'oops'];

export const RARITY_LABEL: Record<Rarity, string> = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };
export const RARITY_ES: Record<Rarity, string> = { common: 'Común', rare: 'Raro', epic: 'Épico', legendary: 'Legendario' };

export interface AchievementDef {
  id: string;
  metric: string;
  tiers: [number, number, number];
  title: string;
  sticker: string;
  name: string;
  icon: string;
  /** "{n}" is replaced by the tier goal. */
  goal: string;
  es: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'scholar', metric: 'lesson', tiers: [5, 25, 100], title: 'title-scholar', sticker: 'ach-book-worm', name: 'Scholar', icon: '📘', goal: 'Complete {n} lesson sections', es: 'Completa {n} secciones de lecciones' },
  { id: 'bug-hunter', metric: 'review', tiers: [3, 15, 50], title: 'title-bug-hunter', sticker: 'ach-bug-hunter', name: 'Bug Hunter', icon: '🐛', goal: 'Finish {n} Bug Hunt rounds', es: 'Termina {n} rondas de Caza de bugs' },
  { id: 'karaoke', metric: 'song', tiers: [3, 15, 50], title: 'title-karaoke-star', sticker: 'ach-mic-drop', name: 'Karaoke Star', icon: '🎵', goal: 'Finish {n} songs', es: 'Termina {n} canciones' },
  { id: 'movie-buff', metric: 'scene', tiers: [3, 15, 50], title: 'title-movie-buff', sticker: 'ach-director', name: 'Movie Buff', icon: '🎬', goal: 'Finish {n} scenes', es: 'Termina {n} escenas' },
  { id: 'arcade-ace', metric: 'arcade', tiers: [5, 25, 100], title: 'title-arcade-ace', sticker: 'ach-arcade-ace', name: 'Arcade Ace', icon: '🕹️', goal: 'Play {n} arcade games', es: 'Juega {n} partidas del arcade' },
  { id: 'duelist', metric: 'duel_win', tiers: [1, 10, 40], title: 'title-duelist', sticker: 'ach-duel-champ', name: 'Duelist', icon: '🤺', goal: 'Win {n} online duels', es: 'Gana {n} duelos en línea' },
  { id: 'perfectionist', metric: 'perfect', tiers: [1, 10, 30], title: 'title-perfectionist', sticker: 'ach-flawless', name: 'Perfectionist', icon: '💯', goal: 'Get {n} perfect runs', es: 'Consigue {n} partidas perfectas' },
  { id: 'quester', metric: 'quest', tiers: [3, 15, 60], title: 'title-quester', sticker: 'ach-quest-master', name: 'Quester', icon: '📋', goal: 'Complete {n} daily quests', es: 'Completa {n} misiones diarias' },
  { id: 'boss-slayer', metric: 'game', tiers: [3, 15, 40], title: 'title-boss-slayer', sticker: 'ach-boss-slayer', name: 'Boss Slayer', icon: '⚔️', goal: 'Finish {n} Boss Game runs', es: 'Termina {n} partidas del Boss Game' },
];

/** Rewards per achievement tier (bronze, silver, gold). Same as reward_grant() in SQL. */
export const TIER_REWARDS = [
  { name: 'Bronze', icon: '🥉', xp: 20, coins: 25 },
  { name: 'Silver', icon: '🥈', xp: 50, coins: 60 },
  { name: 'Gold', icon: '🥇', xp: 100, coins: 150 },
] as const;

export interface QuestDef {
  id: string;
  source: string;
  target: number;
  text: string;
  es: string;
  to: string;
}

export const QUESTS: QuestDef[] = [
  { id: 'q-song', source: 'song', target: 1, text: 'Finish a song in Sing & Learn', es: 'Termina una canción', to: '/canciones' },
  { id: 'q-scene', source: 'scene', target: 1, text: 'Finish a scene in Scene Practice', es: 'Termina una escena', to: '/escenas' },
  { id: 'q-arcade', source: 'arcade', target: 2, text: 'Play 2 arcade games', es: 'Juega 2 partidas del arcade', to: '/arcade' },
  { id: 'q-lesson', source: 'lesson', target: 3, text: 'Complete 3 lesson sections', es: 'Completa 3 secciones de lecciones', to: '/' },
  { id: 'q-review', source: 'review', target: 1, text: 'Finish a Bug Hunt round', es: 'Termina una ronda de Caza de bugs', to: '/repaso' },
  { id: 'q-game', source: 'game', target: 1, text: 'Play the Vocab Boss Game', es: 'Juega el Vocab Boss Game', to: '/juego' },
  { id: 'q-perfect', source: 'perfect', target: 1, text: 'Get a perfect song, scene or arcade run', es: 'Consigue una partida perfecta', to: '/canciones' },
];
export const QUEST_BY_ID: Record<string, QuestDef> = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
export const QUEST_REWARD = { xp: 30, coins: 15 };

/** XP needed to reach a level: 25·L·(L−1) → L2 = 50, L5 = 500, L10 = 2250 (same as SQL). */
export const levelXp = (level: number) => 25 * level * (level - 1);
export function levelFromXp(xp: number): number {
  return Math.min(99, Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, xp)) / 25)) / 2)));
}
