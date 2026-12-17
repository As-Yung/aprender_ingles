import { beforeEach, describe, expect, it } from 'vitest';
import { loadAllLevels } from '../content';
import { isLearned, newCard, review, type SrsCard } from '../core/srs/leitner';
import { countLearned, vocabStats } from '../core/vocab/stats';
import {
  addLearnedToday,
  buildQuestion,
  collectWords,
  getLearnedToday,
  isCorrect,
  kindFor,
  pickDue,
  pickNew,
  pickPractice,
  seenWords,
  suggestedLevel,
  wordStatus,
} from '../modules/words/logic';

const DAY = 86_400_000;
const card = (box: number, due = 0): SrsCard => ({ box, due, reviews: box });

describe('vocab stats (shared with exams)', () => {
  it('counts learned from box 3 and filters by prefix', () => {
    const srs = { 'a1/t/hello': card(3), 'a1/t/bye': card(1), 'a1/u/cat': card(5, Date.now() + DAY), 'b1/x/deploy': card(4) };
    expect(vocabStats(srs)).toMatchObject({ studied: 4, learned: 3, mastered: 1, due: 3 });
    expect(vocabStats(srs, 'a1/')).toMatchObject({ studied: 3, learned: 2 });
    expect(vocabStats(srs, 'a1/t/')).toMatchObject({ studied: 2, learned: 1 });
    expect(countLearned(srs, 'a1/t', ['hello', 'bye', 'nope'])).toBe(1);
  });

  it('a new word needs two correct spaced reviews to be learned', () => {
    let c = review(undefined, true);
    expect(isLearned(c)).toBe(false);
    c = review(c, true);
    expect(isLearned(c)).toBe(true);
    expect(isLearned(review(c, false))).toBe(false);
    expect(wordStatus(undefined)).toBe('new');
    expect(wordStatus(newCard())).toBe('learning');
    expect(wordStatus(card(5))).toBe('mastered');
  });
});

describe('words logic', () => {
  it('collects the whole course and picks new / due words', async () => {
    const levels = await loadAllLevels();
    const words = collectWords(levels);
    expect(words.length).toBeGreaterThan(100);
    expect(new Set(words.map((w) => w.key)).size).toBe(words.length);

    const first = pickNew(words, {}, 'a1', 5);
    expect(first).toHaveLength(5);
    expect(first.every((w) => w.levelId === 'a1')).toBe(true);
    const srs = Object.fromEntries(first.map((w) => [w.key, card(1)]));
    const next = pickNew(words, srs, 'a1', 5);
    expect(next.some((w) => srs[w.key])).toBe(false);
    expect(pickNew(words, {}, 'c2', 3).every((w) => w.levelId === 'c2')).toBe(true);

    srs[first[0]!.key] = card(2, Date.now() + DAY);
    const due = pickDue(words, srs);
    expect(due).toHaveLength(4);
  });

  it('builds questions with 4 distinct options including the answer', async () => {
    const words = collectWords(await loadAllLevels());
    for (const w of words) {
      for (const kind of ['meaning', 'english', 'listen'] as const) {
        const q = buildQuestion(w, kind, words);
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options.map((o) => o.toLowerCase())).size).toBe(q.options.length);
        expect(q.options).toHaveLength(4);
      }
    }
    const t = buildQuestion(words[0]!, 'type', words);
    expect(isCorrect(t, `  ${words[0]!.item.term.toUpperCase()}! `)).toBe(true);
    expect(isCorrect(t, 'zzz')).toBe(false);
  });

  it('practice anytime picks seen words even when not due', async () => {
    const words = collectWords(await loadAllLevels());
    const a1 = words.filter((w) => w.levelId === 'a1').slice(0, 6);
    const later = Date.now() + 10 * DAY;
    const srs: Record<string, SrsCard> = {
      [a1[0]!.key]: card(1, later),
      [a1[1]!.key]: card(2, later),
      [a1[2]!.key]: card(3, later),
      [a1[3]!.key]: card(5, later),
    };
    expect(pickDue(words, srs)).toHaveLength(0);
    expect(seenWords(words, srs, 'all', 'all')).toHaveLength(4);
    expect(seenWords(words, srs, 'a1', 'learning').map((w) => w.key)).toEqual([a1[0]!.key, a1[1]!.key]);
    expect(seenWords(words, srs, 'a1', 'learned')).toHaveLength(2);
    expect(seenWords(words, srs, 'b1', 'all')).toHaveLength(0);
    const pick = pickPractice(seenWords(words, srs, 'all', 'all'), 3);
    expect(pick).toHaveLength(3);
    expect(new Set(pick.map((w) => w.key)).size).toBe(3);
    expect(pickPractice(seenWords(words, srs, 'all', 'all'), 10)).toHaveLength(4);
  });

  it('question gets harder as the box goes up', () => {
    expect(kindFor(undefined)).toBe('meaning');
    expect(['english', 'listen']).toContain(kindFor(card(2)));
    expect(['type', 'listen']).toContain(kindFor(card(4)));
  });

  it('suggests the level of the last practised topic', () => {
    expect(suggestedLevel({})).toBe('a1');
    expect(suggestedLevel({ 'a1/x': { vocabulario: { updatedAt: 1 } }, 'b2/y': { notes: { updatedAt: 5 } } })).toBe('b2');
  });

  describe('daily counter', () => {
    beforeEach(() => localStorage.clear());
    it('adds up within the day', () => {
      expect(getLearnedToday()).toBe(0);
      addLearnedToday(5);
      expect(addLearnedToday(3)).toBe(8);
      localStorage.setItem('ai.words.daily', JSON.stringify({ day: '2000-01-01', count: 9 }));
      expect(getLearnedToday()).toBe(0);
    });
  });
});
