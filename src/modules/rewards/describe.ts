import { ACHIEVEMENTS, ITEM_BY_ID, QUEST_BY_ID, TIER_REWARDS } from './catalog';
import type { RewardEvent } from './api';

export interface EventView {
  icon: string;
  text: string;
  /** "+29 XP · +11 coins · +1 chest" */
  gains: string;
  big?: boolean;
  item?: string;
}

const SOURCE: Record<string, [string, string]> = {
  welcome: ['👋', 'Welcome gift!'],
  lesson: ['📘', 'Lesson section done'],
  review: ['🐛', 'Bug Hunt round done'],
  game: ['⚔️', 'Boss Game run done'],
  song: ['🎵', 'Song finished'],
  scene: ['🎬', 'Scene finished'],
  arcade: ['🕹️', 'Arcade game done'],
  perfect: ['💯', 'Perfect run!'],
  daily_chest: ['🎁', 'All daily quests done: daily chest!'],
  freeze: ['🧊', 'A streak freeze saved your streak'],
};

export function gainsText(e: Pick<RewardEvent, 'xp' | 'coins' | 'chests'>): string {
  const parts: string[] = [];
  if (e.xp > 0) parts.push(`+${e.xp} XP`);
  if (e.coins > 0) parts.push(`+${e.coins} 🪙`);
  if (e.chests > 0) parts.push(`+${e.chests} 🎁`);
  return parts.join(' · ');
}

export function describeEvent(e: RewardEvent): EventView {
  const d = e.detail ?? {};
  const gains = gainsText(e);
  switch (e.source) {
    case 'level': {
      const items = Array.isArray(d.items) ? (d.items as string[]) : [];
      const names = items.map((i) => ITEM_BY_ID[i]?.name).filter(Boolean);
      return {
        icon: '⭐',
        text: `Level ${String(d.level)}!${names.length ? ` Unlocked: ${names.join(', ')}` : ''}`,
        gains,
        big: true,
        item: items[0],
      };
    }
    case 'achievement': {
      const a = ACHIEVEMENTS.find((x) => x.id === d.achievement);
      const tier = TIER_REWARDS[Number(d.tier) - 1];
      const item = typeof d.item === 'string' ? d.item : undefined;
      return {
        icon: tier?.icon ?? '🏅',
        text: `Achievement: ${a?.name ?? 'New'} (${tier?.name ?? ''})${item ? ` · ${ITEM_BY_ID[item]?.kind === 'title' ? 'title' : 'sticker'} “${ITEM_BY_ID[item]?.name}”` : ''}`,
        gains,
        big: Number(d.tier) === 3,
        item,
      };
    }
    case 'quest': {
      const q = QUEST_BY_ID[String(d.quest)];
      return { icon: '📋', text: `Quest complete: ${q?.text ?? ''}`, gains };
    }
    case 'duel_win':
      return { icon: '🏆', text: `You won the duel${d.vs ? ` vs ${String(d.vs)}` : ''}!`, gains };
    case 'duel':
      return { icon: '🤺', text: `Good fight${d.vs ? ` vs ${String(d.vs)}` : ''}. Rewards for playing!`, gains };
    default: {
      const [icon, text] = SOURCE[e.source] ?? ['✨', 'Reward'];
      return { icon, text, gains, big: e.source === 'daily_chest' };
    }
  }
}
