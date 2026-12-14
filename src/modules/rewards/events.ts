import type { ActivityKind } from './api';

/**
 * Tiny event bus so any screen can report an activity or ask for a refresh without
 * depending on React context order. RewardsProvider (in the layout) listens.
 */
export const ACTIVITY_EVENT = 'rewards:activity';
export const REFRESH_EVENT = 'rewards:refresh';

export interface ActivityDetail {
  kind: ActivityKind;
  ref: string;
}

export function reportActivity(kind: ActivityKind, ref: string = newRef()): void {
  window.dispatchEvent(new CustomEvent<ActivityDetail>(ACTIVITY_EVENT, { detail: { kind, ref } }));
}

/** Ask the rewards provider to check for new rewards now (e.g. after a song or a duel). */
export function refreshRewards(delayMs = 800): void {
  window.setTimeout(() => window.dispatchEvent(new Event(REFRESH_EVENT)), delayMs);
}

export function newRef(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  const h = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${h()}${h()}-${h()}-4${h().slice(1)}-a${h().slice(1)}-${h()}${h()}${h()}`;
}
