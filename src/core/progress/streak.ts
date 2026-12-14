import type { ProgressData } from './types';

export type Streak = ProgressData['streak'];

/** Calendar day (YYYY-MM-DD) in the learner's own time zone, not UTC. */
export function localDay(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** The local day before `date` (safe across daylight-saving changes). */
export function previousDay(date: Date = new Date()): string {
  return localDay(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, 12));
}

/** Counts today's activity: +1 if the last active day was yesterday, keeps it if already counted today, else restarts at 1. */
export function bumpStreak(streak: Streak, now: Date = new Date()): Streak {
  const today = localDay(now);
  if (streak.lastDay === today && streak.count > 0) return streak;
  return { lastDay: today, count: streak.lastDay === previousDay(now) ? streak.count + 1 : 1 };
}

/** Streak to show: still alive if the learner practised today or yesterday, otherwise it's broken (0). */
export function currentStreak(streak: Streak, now: Date = new Date()): number {
  if (!streak.lastDay || streak.count <= 0) return 0;
  return streak.lastDay === localDay(now) || streak.lastDay === previousDay(now) ? streak.count : 0;
}

/** True when today's activity is already counted. */
export function practisedToday(streak: Streak, now: Date = new Date()): boolean {
  return streak.lastDay === localDay(now) && streak.count > 0;
}
