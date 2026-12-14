import { useSyncExternalStore } from 'react';

/**
 * Emotes and stickers players can send during a PvP match.
 *
 * Hook for the rewards system: call `registerEmotes([...])` with the stickers the player has
 * unlocked (ids like "sticker:robot-wave"), and replace `public.pvp_emote_allowed` on the server
 * so it also accepts them. Ids must match /^[a-z0-9:_-]{1,40}$/.
 */
export interface Emote {
  id: string;
  /** Emoji shown in the button and the bubble. */
  emoji: string;
  /** Optional picture (sticker art). Same-origin path or https URL. */
  image?: string;
  label: string;
}

export const FREE_EMOTES: Emote[] = [
  { id: 'gg', emoji: '🤝', label: 'GG!' },
  { id: 'wow', emoji: '😮', label: 'Wow!' },
  { id: 'fire', emoji: '🔥', label: 'On fire!' },
  { id: 'clap', emoji: '👏', label: 'Nice one!' },
  { id: 'laugh', emoji: '😂', label: 'Haha' },
  { id: 'think', emoji: '🤔', label: 'Hmm…' },
  { id: 'oops', emoji: '😅', label: 'Oops!' },
  { id: 'cool', emoji: '😎', label: 'Too easy' },
];

export const EMOTE_ID = /^[a-z0-9:_-]{1,40}$/;

let extra: Emote[] = [];
const listeners = new Set<() => void>();

/** Adds (or replaces, by id) emotes unlocked by the player. Invalid ids are ignored. */
export function registerEmotes(list: Emote[]): void {
  const valid = list.filter((e) => EMOTE_ID.test(e.id) && !FREE_EMOTES.some((f) => f.id === e.id));
  const byId = new Map(extra.map((e) => [e.id, e]));
  for (const e of valid) byId.set(e.id, e);
  extra = [...byId.values()];
  listeners.forEach((l) => l());
}

export function clearExtraEmotes(): void {
  extra = [];
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => extra;

/** Free emotes + the ones the player unlocked. */
export function useEmotes(): Emote[] {
  const more = useSyncExternalStore(subscribe, snapshot, snapshot);
  return more.length ? [...FREE_EMOTES, ...more] : FREE_EMOTES;
}

/** How to show an emote someone sent (unknown sticker ids still show something). */
export function emoteInfo(id: string): Emote {
  return FREE_EMOTES.find((e) => e.id === id) ?? extra.find((e) => e.id === id) ?? { id, emoji: '🎁', label: 'Sticker' };
}
