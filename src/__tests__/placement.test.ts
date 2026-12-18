import { describe, expect, it } from 'vitest';
import { collectSpeech } from '../core/speech/catalog';
import { sanitizeProgress } from '../core/progress/types';
import { BANK, PLACEMENT_LEVELS, placementSpeech } from '../modules/placement/bank';
import { buildResult, drawStage, nextStage, placeLevel, sanitizePlacement, STAGE_SIZE, type StageScore } from '../modules/placement/placement';

const s = (level: StageScore['level'], right: number): StageScore => ({ level, right, total: STAGE_SIZE });

describe('placement test bank', () => {
  it('has enough well-formed questions per level', () => {
    const ids = new Set<string>();
    for (const lv of PLACEMENT_LEVELS) {
      const qs = BANK[lv];
      expect(qs.length).toBeGreaterThanOrEqual(10);
      expect(qs.some((q) => q.kind === 'listen')).toBe(true);
      for (const q of qs) {
        expect(ids.has(q.id)).toBe(false);
        ids.add(q.id);
        expect(q.level).toBe(lv);
        expect(new Set(q.options.map((o) => o.toLowerCase())).size).toBe(4);
        expect(q.es.length).toBeGreaterThan(10);
        if (q.kind === 'listen') expect(q.audio).toBeTruthy();
        if (q.kind === 'reading') expect(q.passage).toBeTruthy();
      }
    }
  });

  it('listening sentences are included in the generated audio', () => {
    const texts = new Set(collectSpeech([], {}, placementSpeech()).map((i) => i.text));
    for (const t of placementSpeech()) expect(texts.has(t)).toBe(true);
  });

  it('draws a stage of distinct questions with one listening item and shuffled options', () => {
    for (const lv of PLACEMENT_LEVELS) {
      const st = drawStage(lv);
      expect(st).toHaveLength(STAGE_SIZE);
      expect(new Set(st.map((q) => q.id)).size).toBe(STAGE_SIZE);
      expect(st.filter((q) => q.kind === 'listen').length).toBeGreaterThanOrEqual(1);
      for (const q of st) {
        expect([...q.shown].sort()).toEqual([...q.options].sort());
        expect(q.correct).toBe(q.options[0]);
      }
    }
  });
});

describe('placement test rules', () => {
  it('climbs while stages are passed and stops at the first failed one', () => {
    expect(nextStage([])).toBe('a1');
    expect(nextStage([s('a1', 4)])).toBe('a2');
    expect(nextStage([s('a1', 5), s('a2', 3)])).toBeNull();
    expect(nextStage(PLACEMENT_LEVELS.map((l) => s(l, 5)))).toBeNull();
  });

  it('places at the first level not passed, or C2 when all pass', () => {
    expect(placeLevel([s('a1', 2)])).toBe('a1');
    expect(placeLevel([s('a1', 5), s('a2', 4), s('b1', 1)])).toBe('b1');
    expect(placeLevel(PLACEMENT_LEVELS.map((l) => s(l, 4)))).toBe('c2');
  });

  it('keeps a history of attempts, newest first', () => {
    const first = buildResult([s('a1', 5), s('a2', 1)], undefined, 1000);
    expect(first).toMatchObject({ level: 'a2', pct: 60 });
    const second = buildResult([s('a1', 5), s('a2', 5), s('b1', 0)], first, 2000);
    expect(second.level).toBe('b1');
    expect(second.history.map((h) => h.at)).toEqual([2000, 1000]);
  });

  it('sanitizes stored results and survives a progress round-trip', () => {
    expect(sanitizePlacement({ level: 'z9', pct: 50, at: 1 })).toBeUndefined();
    expect(sanitizePlacement(null)).toBeUndefined();
    const res = buildResult([s('a1', 5), s('a2', 2)], undefined, 5);
    const back = sanitizeProgress(JSON.parse(JSON.stringify({ placement: res })));
    expect(back.placement).toEqual(res);
    expect(sanitizePlacement({ level: 'b2', pct: 400, at: 3, stages: [{ level: 'x', right: 1, total: 5 }] })).toEqual({
      level: 'b2',
      pct: 100,
      at: 3,
      stages: [],
      history: [{ level: 'b2', pct: 100, at: 3 }],
    });
  });
});
