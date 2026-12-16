import { describe, expect, it } from 'vitest';
import { bumpStreak, currentStreak, localDay, mergeStreak, practisedToday, previousDay } from '../core/progress/streak';

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);

describe('day streak', () => {
  it('uses the local calendar day, not UTC', () => {
    // 11:30 PM local stays on the same day even where UTC has already moved on.
    expect(localDay(at(2026, 12, 14, 23, 30))).toBe('2026-12-14');
    expect(localDay(at(2026, 12, 15, 0, 5))).toBe('2026-12-15');
  });

  it('knows yesterday across months, years and DST', () => {
    expect(previousDay(at(2026, 3, 1))).toBe('2026-02-28');
    expect(previousDay(at(2027, 1, 1, 0, 10))).toBe('2026-12-31');
    expect(previousDay(at(2026, 3, 30, 0, 30))).toBe('2026-03-29');
  });

  it('starts at 1 on the first activity', () => {
    expect(bumpStreak({ lastDay: '', count: 0 }, at(2026, 12, 14))).toEqual({ lastDay: '2026-12-14', count: 1 });
  });

  it('counts each day only once', () => {
    const s = { lastDay: '2026-12-14', count: 3 };
    expect(bumpStreak(s, at(2026, 12, 14, 22))).toBe(s);
  });

  it('grows when you practise on consecutive days (late night counts for that day)', () => {
    let s = bumpStreak({ lastDay: '', count: 0 }, at(2026, 12, 13, 21));
    s = bumpStreak(s, at(2026, 12, 14, 23, 50));
    s = bumpStreak(s, at(2026, 12, 15, 0, 10));
    expect(s).toEqual({ lastDay: '2026-12-15', count: 3 });
  });

  it('restarts at 1 after missing a day', () => {
    expect(bumpStreak({ lastDay: '2026-12-12', count: 9 }, at(2026, 12, 14))).toEqual({
      lastDay: '2026-12-14',
      count: 1,
    });
  });

  it('shows 0 once the streak is broken, instead of the old number', () => {
    const s = { lastDay: '2026-12-12', count: 9 };
    expect(currentStreak(s, at(2026, 12, 13))).toBe(9); // yesterday → still alive today
    expect(currentStreak(s, at(2026, 12, 14))).toBe(0); // missed a whole day
    expect(currentStreak({ lastDay: '', count: 0 }, at(2026, 12, 14))).toBe(0);
  });

  it('tells whether today is already done', () => {
    expect(practisedToday({ lastDay: '2026-12-14', count: 2 }, at(2026, 12, 14, 8))).toBe(true);
    expect(practisedToday({ lastDay: '2026-12-13', count: 2 }, at(2026, 12, 14, 8))).toBe(false);
  });
});

describe('missedDays (streak freezes)', () => {
  const now = new Date(2026, 11, 14, 10);
  it('lists the missed days when the streak broke by 1 or 2 days', async () => {
    const { missedDays } = await import('../core/progress/streak');
    expect(missedDays({ lastDay: '2026-12-13', count: 4 }, 2, now)).toEqual([]);
    expect(missedDays({ lastDay: '2026-12-12', count: 4 }, 2, now)).toEqual(['2026-12-13']);
    expect(missedDays({ lastDay: '2026-12-11', count: 4 }, 2, now)).toEqual(['2026-12-12', '2026-12-13']);
    expect(missedDays({ lastDay: '2026-12-10', count: 4 }, 2, now)).toEqual([]);
    expect(missedDays({ lastDay: '', count: 0 }, 2, now)).toEqual([]);
  });
});

describe('mergeStreak (two tabs or devices)', () => {
  it('a stale copy never shrinks the streak', () => {
    const fresh = { lastDay: '2026-12-16', count: 2 };
    const stale = { lastDay: '2026-12-16', count: 1 };
    expect(mergeStreak(stale, fresh)).toEqual(fresh);
    expect(mergeStreak(fresh, stale)).toEqual(fresh);
  });

  it('joins runs that touch: 5 days up to yesterday + today on another device = 6', () => {
    expect(mergeStreak({ lastDay: '2026-12-16', count: 1 }, { lastDay: '2026-12-15', count: 5 })).toEqual({
      lastDay: '2026-12-16',
      count: 6,
    });
  });

  it('keeps the latest run when there is a missed day in between', () => {
    expect(mergeStreak({ lastDay: '2026-12-16', count: 1 }, { lastDay: '2026-12-14', count: 9 })).toEqual({
      lastDay: '2026-12-16',
      count: 1,
    });
  });

  it('works across month ends and ignores empty copies', () => {
    expect(mergeStreak({ lastDay: '2027-01-01', count: 1 }, { lastDay: '2026-12-31', count: 3 })).toEqual({
      lastDay: '2027-01-01',
      count: 4,
    });
    expect(mergeStreak({ lastDay: '', count: 0 }, { lastDay: '2026-12-15', count: 2 })).toEqual({ lastDay: '2026-12-15', count: 2 });
  });
});
