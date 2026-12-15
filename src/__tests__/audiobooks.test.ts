import { describe, expect, it } from 'vitest';
import { LEVELS } from '../content';
import { collectSpeech } from '../core/speech/catalog';
import { canDelete } from '../modules/audiobooks/api';
import { BOOKS, allSentences, audiobookSpeech, bookStats } from '../modules/audiobooks/catalog';
import { buildDict, cleanPhrase, glossWords, lemmaCandidates, lookup, phraseSpans } from '../modules/audiobooks/dictionary';
import { pagesToChapters, splitSentences } from '../modules/audiobooks/pdf';

describe('Audiobooks content', () => {
  it('has one book per level with unique ids', () => {
    expect(new Set(BOOKS.map((b) => b.id)).size).toBe(BOOKS.length);
    for (const l of LEVELS) expect(BOOKS.some((b) => b.level === l.id)).toBe(true);
  });

  it.each(BOOKS.map((b) => [b.id, b] as const))('%s: every sentence has English and Spanish', (_id, book) => {
    expect(book.chapters.length).toBeGreaterThanOrEqual(3);
    for (const ch of book.chapters) {
      expect(ch.title && ch.titleEs).toBeTruthy();
      for (const s of ch.paragraphs.flat()) {
        expect(s.en.trim()).toBe(s.en);
        expect(s.es.trim()).toBe(s.es);
        expect(s.en).toMatch(/[.!?”"]$/);
        expect(s.es).toMatch(/[.!?”"»]$/);
      }
    }
    expect(bookStats(book).words).toBeGreaterThan(200);
  });

  it.each(BOOKS.map((b) => [b.id, b] as const))('%s: every glossary entry appears in the story', (_id, book) => {
    const text = ` ${[book.title, ...book.chapters.map((c) => c.title), ...allSentences(book).map((s) => s.en)].map(cleanPhrase).join(' ')} `;
    for (const k of Object.keys(book.glossary)) {
      expect(k, 'glossary keys are lowercase').toBe(k.toLowerCase());
      expect(text.includes(` ${cleanPhrase(k)} `), `"${k}" not found in ${book.id}`).toBe(true);
    }
  });

  it('sends every sentence to the natural-voice generator', () => {
    const texts = new Set(collectSpeech([], {}, audiobookSpeech()).map((i) => i.text));
    for (const b of BOOKS) for (const s of allSentences(b)) expect(texts.has(s.en.normalize('NFC'))).toBe(true);
  });
});

describe('Audiobook dictionary', () => {
  const dict = buildDict({ sensor: 'sensor (vocab)' }, { 'nice to meet you': 'mucho gusto', "i'm on it": 'me encargo' });

  it('finds inflected forms and phrases', () => {
    expect(lemmaCandidates('sensors')).toContain('sensor');
    expect(lemmaCandidates('tried')).toContain('try');
    expect(lemmaCandidates('stopped')).toContain('stop');
    expect(lookup(dict, 'Sensors,')?.es).toBe('sensor (vocab)');
    expect(lookup(dict, '“Nice to meet you,”')?.es).toBe('mucho gusto');
    expect(lookup(dict, 'I’m on it.')?.es).toBe('me encargo');
    expect(lookup(dict, 'the')?.es).toContain('el');
    expect(lookup(dict, 'xyzzy')).toBeNull();
  });

  it('glosses phrases word by word and spots multi-word expressions', () => {
    expect(glossWords(dict, 'the big sensor').map((g) => g.es)).toEqual([expect.any(String), 'grande', 'sensor (vocab)']);
    const words = '“Welcome, Maya! Nice to meet you,” he says.'.split(' ');
    expect(phraseSpans(words, dict, new Set(['nice to meet you']))).toEqual([{ start: 2, end: 5, key: 'nice to meet you' }]);
  });
});

describe('Uploaded PDF books', () => {
  it('splits page text into sentences and chapters', () => {
    expect(splitSentences('Hello there. Mr. Smith went home!\nIt was late… “Really?” she asked.')).toEqual([
      'Hello there.',
      'Mr. Smith went home!',
      'It was late…',
      '“Really?” she asked.',
    ]);
    const chapters = pagesToChapters(['One. Two. Three. Four. Five.', '   ', 'Last page with no full stop']);
    expect(chapters.map((c) => c.title)).toEqual(['Page 1', 'Page 3']);
    expect(chapters[0]!.paragraphs.map((p) => p.length)).toEqual([4, 1]);
    expect(chapters[1]!.page).toBe(2);
  });

  it('only the uploader or the admin can delete', () => {
    const book = { owner_id: 'u1' };
    expect(canDelete(book, { id: 'u1', role: 'student' })).toBe(true);
    expect(canDelete(book, { id: 'u2', role: 'student' })).toBe(false);
    expect(canDelete(book, { id: 'u2', role: 'admin' })).toBe(true);
    expect(canDelete(book, null)).toBe(false);
  });
});

describe('Uploaded books AI (voice + translation in the browser)', () => {
  it('CSP allows only Hugging Face for the models and WebAssembly; ONNX Runtime is served from our site', async () => {
    const { readFileSync } = await import('node:fs');
    const vite = readFileSync('vite.config.ts', 'utf8');
    expect(vite).toContain('https://huggingface.co https://*.hf.co"');
    expect(vite).toContain("'wasm-unsafe-eval'");
    expect(vite).toContain('ortAssetsPlugin()');
    const worker = readFileSync('src/modules/audiobooks/ai/worker.ts', 'utf8');
    expect(worker).toContain('wasmPaths = `${base}ort/`');
  });
});
