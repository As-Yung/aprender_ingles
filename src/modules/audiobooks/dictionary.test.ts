import { describe, expect, it } from 'vitest';
import { buildDict, lookup } from './dictionary';

describe('common words dictionary', () => {
  const dict = buildDict();
  it('knows everyday song and scene words, contractions included', () => {
    for (const w of ['love', 'trust', "you're", 'You’re', 'heart', 'baby', "I'm", 'gonna', 'tonight']) {
      expect(lookup(dict, w)?.es, w).toBeTruthy();
    }
  });
  it('still finds inflected forms', () => {
    expect(lookup(dict, 'dreams')?.es).toBeTruthy();
    expect(lookup(dict, 'trusted')?.es).toBeTruthy();
  });
});
