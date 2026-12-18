import { describe, expect, it } from 'vitest';
import { loadAllLevels } from '../content';
import { collectItems, diffWords, hintFor, isClose, missedWordKeys, modeFor, pickRound, scoreAnswer } from '../modules/dictation/logic';

describe('dictation compare', () => {
  it('ignores case, punctuation, curly apostrophes and numbers as digits', () => {
    expect(scoreAnswer('Hello, my name is Ana.', 'hello my name is ana').score).toBe(1);
    expect(scoreAnswer('I’m not entirely convinced.', "i'm not entirely convinced").score).toBe(1);
    expect(scoreAnswer('I have three cats.', 'I have 3 cats').score).toBe(1);
  });

  it('marks small typos, wrong, missing and extra words', () => {
    const d = diffWords('Where are you from?', 'were are from today');
    expect(d.map((t) => t.status)).toEqual(['close', 'ok', 'missing', 'ok', 'extra']);
    expect(diffWords('Nice to meet you.', 'Nice to meat you').map((t) => t.status)).toEqual(['ok', 'ok', 'close', 'ok']);
    expect(diffWords('She is my teacher.', 'She is my brother').at(-1)?.status).toBe('wrong');
  });

  it('a missing apostrophe is a small typo, short words must be exact', () => {
    expect(isClose("don't", 'dont')).toBe(true);
    expect(isClose('is', 'it')).toBe(false);
    expect(isClose('password', 'pasword')).toBe(true);
  });

  it('scores: perfect 1, half typos, empty 0, hint caps at 70%', () => {
    expect(scoreAnswer('Use a long password.', '').score).toBe(0);
    expect(scoreAnswer('Use a long password.', 'Use a long password', true).score).toBe(0.7);
    const s = scoreAnswer('Use a long password.', 'Use a long pasword').score;
    expect(s).toBeGreaterThan(0.8);
    expect(s).toBeLessThan(1);
  });

  it('hint shows only the first letter of each word', () => {
    expect(hintFor('Hello, my name is Ana.')).toBe('H____, m_ n___ i_ A__.');
  });
});

describe('dictation pool', () => {
  it('every level has enough words, short and long sentences, mostly with Spanish', async () => {
    for (const level of await loadAllLevels()) {
      const items = collectItems(level);
      for (const m of ['words', 'short', 'long'] as const) {
        expect(items.filter((i) => modeFor(i.en) === m).length, `${level.id} ${m}`).toBeGreaterThanOrEqual(10);
      }
      expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
      expect(items.filter((i) => i.es).length / items.length).toBeGreaterThan(0.8);
    }
  });

  it('rounds prefer texts not heard recently', async () => {
    const [a1] = await loadAllLevels();
    const items = collectItems(a1!);
    const first = pickRound(items, 'short');
    expect(first).toHaveLength(10);
    const second = pickRound(items, 'short', first.map((i) => i.id));
    expect(second.some((i) => first.includes(i))).toBe(false);
  });

  it('course words typed wrong become bugs, right ones count as right', async () => {
    const [a1] = await loadAllLevels();
    const item = collectItems(a1!).find((i) => i.wordKeys.length > 0 && modeFor(i.en) !== 'words')!;
    const term = item.wordKeys[0]!.split('/').slice(2).join('/');
    const wrong = scoreAnswer(item.en, item.en.replace(new RegExp(term, 'i'), 'zzzz'));
    expect(missedWordKeys(item, wrong.diff).missed).toContain(item.wordKeys[0]);
    expect(missedWordKeys(item, scoreAnswer(item.en, item.en).diff).right).toEqual(item.wordKeys);
  });
});
