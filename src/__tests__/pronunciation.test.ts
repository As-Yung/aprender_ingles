import { describe, expect, it } from 'vitest';
import { loadAllLevels } from '../content';
import { levelPhrases, topicPhrases } from '../modules/pronunciation/phrases';
import { scorePronunciation, wordSimilarity } from '../modules/pronunciation/score';

const statuses = (t: string, h: string) => scorePronunciation(t, h).words.map((w) => w.status);

describe('pronunciation scoring', () => {
  it('gives 100% when every word is heard (case and punctuation ignored)', () => {
    const r = scorePronunciation('Hi, I’m a backend developer.', "hi I'm a backend developer");
    expect(r.score).toBe(100);
    expect(r.words.every((w) => w.status === 'ok')).toBe(true);
  });

  it('marks a similar-sounding word as close and a missing one as missed', () => {
    const r = scorePronunciation('I think the server is down', 'I sink the server down');
    expect(r.words.map((w) => w.status)).toEqual(['ok', 'close', 'ok', 'ok', 'missed', 'ok']);
    expect(r.words[1]!.heard).toBe('sink');
    expect(r.score).toBe(75);
  });

  it('marks a totally different word as missed and keeps extra words apart', () => {
    const r = scorePronunciation('Deploy the app', 'please banana the app');
    expect(r.words.map((w) => w.status)).toEqual(['missed', 'ok', 'ok']);
    expect(r.extra.length).toBeGreaterThan(0);
  });

  it('accepts homophones and digits', () => {
    expect(statuses('I need two sensors for this', 'I need 2 sensors four this')).toEqual(['ok', 'ok', 'ok', 'ok', 'ok', 'ok']);
    expect(wordSimilarity('their', "they're")).toBe(1);
  });

  it('nothing heard = 0', () => {
    expect(scorePronunciation('Good morning team', '').score).toBe(0);
  });
});

describe('pronunciation phrases', () => {
  it('every lesson and level has phrases to say', async () => {
    const levels = await loadAllLevels();
    for (const l of levels) {
      expect(levelPhrases(l).length).toBeGreaterThan(20);
      for (const t of l.topics) expect(topicPhrases(t).length, `${l.id}/${t.id}`).toBeGreaterThanOrEqual(3);
    }
  });
});
