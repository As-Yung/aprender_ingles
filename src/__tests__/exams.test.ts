import { describe, expect, it } from 'vitest';
import { loadAllLevels } from '../content';
import { emptyProgress, sanitizeProgress } from '../core/progress/types';
import { bestAtLevel, buildFinalTest, EXAM_SECTION, examStatus, isLearned, lessonScenes, lessonSongs, pickForLesson, PASS } from '../modules/exams/exam';

describe('lesson exams', async () => {
  const levels = await loadAllLevels();

  it('every lesson gets 3 songs and 3 scenes, and neighbours differ', () => {
    for (const lv of levels) {
      const n = lv.topics.length;
      lv.topics.forEach((_, i) => {
        expect(lessonSongs(lv.id, i, n)).toHaveLength(3);
        expect(lessonScenes(lv.id, i, n)).toHaveLength(3);
      });
      if (n > 1) expect(lessonSongs(lv.id, 0, n).map((s) => s.id)).not.toEqual(lessonSongs(lv.id, n - 1, n).map((s) => s.id));
    }
  });

  it('pickForLesson prefers the same level and falls back to close levels', () => {
    const items = [
      { id: 'a', level: 'a1' as const, score: 1 },
      { id: 'b', level: 'b1' as const, score: 50 },
      { id: 'c', level: 'c2' as const, score: 90 },
    ];
    expect(pickForLesson(items, (x) => x, 'a1', 0, 1, 1).map((x) => x.id)).toEqual(['a']);
    expect(pickForLesson(items, (x) => x, 'a1', 0, 1, 3)).toHaveLength(3);
  });

  it('a song played at an easier level does not count', () => {
    const media = { 'song:x': { a1: 100, b2: 60 } };
    expect(bestAtLevel(media, 'song:x', 'b1')).toBe(60);
    expect(bestAtLevel(media, 'song:x', 'a1')).toBe(100);
    expect(bestAtLevel(media, 'song:y', 'a1')).toBe(0);
  });

  it('status: final test opens only when the four parts are passed', () => {
    const lv = levels[0]!;
    const t = lv.topics[0]!;
    const key = `${lv.id}/${t.id}`;
    const d = emptyProgress();
    let s = examStatus(d, lv.id, t, 0, lv.topics.length);
    expect(s.ready).toBe(false);
    expect(s.passed).toBe(false);

    d.media[`song:${s.songs.items[0]!.song.id}`] = { [lv.id]: PASS.song };
    d.media[`scene:${s.scenes.items[1]!.scene.id}`] = { c2: 90 };
    for (const g of s.games.items) d.topics[key] = { ...d.topics[key], [g.id]: { completed: true, score: PASS.games, updatedAt: 1 } };
    s = examStatus(d, lv.id, t, 0, lv.topics.length);
    expect(s.songs.passed && s.scenes.passed && s.games.passed).toBe(true);
    expect(s.vocab.passed).toBe(false);
    expect(s.ready).toBe(false);

    for (const v of t.vocabulary.slice(0, s.vocab.needed)) d.srs[`${key}/${v.term}`] = { box: 3, due: 0, reviews: 2 };
    s = examStatus(d, lv.id, t, 0, lv.topics.length);
    expect(s.vocab.passed).toBe(true);
    expect(s.ready).toBe(true);

    d.topics[key] = { ...d.topics[key], [EXAM_SECTION]: { completed: true, score: 85, updatedAt: 2 } };
    s = examStatus(d, lv.id, t, 0, lv.topics.length);
    expect(s.passed).toBe(true);
    expect(s.score).toBe(85);
  });

  it('isLearned needs box 3', () => {
    expect(isLearned(undefined)).toBe(false);
    expect(isLearned({ box: 2, due: 0, reviews: 1 })).toBe(false);
    expect(isLearned({ box: 3, due: 0, reviews: 2 })).toBe(true);
  });

  for (const lv of levels) {
    for (const t of lv.topics) {
      it(`${lv.id}/${t.id}: final test has valid questions`, () => {
        const qs = buildFinalTest(t);
        expect(qs.length).toBeGreaterThanOrEqual(10);
        for (const q of qs) {
          expect(q.answer).toBeGreaterThanOrEqual(0);
          expect(q.answer).toBeLessThan(q.options.length);
          expect(new Set(q.options).size).toBe(q.options.length);
        }
      });
    }
  }

  it('progress keeps only valid media results', () => {
    const p = sanitizeProgress({ media: { 'song:ok-1': { a1: 80, zz: 5, b1: 'x' }, 'bad key': { a1: 1 }, 'scene:s': { c2: 400 } } });
    expect(p.media).toEqual({ 'song:ok-1': { a1: 80 }, 'scene:s': { c2: 100 } });
  });
});
