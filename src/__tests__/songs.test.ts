import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SONGS, songDifficulty } from '../modules/songs/catalog';
import { GENRES, analyzeLyrics, parseLrc, scoreDifficulty, words, type LyricStats } from '../modules/songs/difficulty';
import { LEVEL_RULES, buildExercise, checkAnswer, normalizeWord } from '../modules/songs/gaps';
import { parseYouTubeId } from '../modules/songs/lrclib';
import { songQueryFromVideo } from '../modules/songs/players';
import type { LevelId } from '../content/types';

// Original practice lyrics written for the tests (not from any real song).
const SLOW = `[00:05.00] I wake up early in the morning
[00:10.00] I open my window and I see the sun
[00:15.00] my coffee is hot and my day is new
[00:20.00] I call my friend and we talk about the rain
[00:25.00]
[00:30.00] we walk to the park and we laugh again
[00:35.00] the city is quiet and my heart is warm`;

const FAST = `[00:01.00] gotta debug the server 'cause the gateway's down, packets dropping all over town
[00:03.00] firmware flashing on the microcontroller, nothin' but latency, I'm the controller
[00:05.00] sensors pinging and the broker's congested, MQTT topics never get rested
[00:07.00] y'all ain't ready for the throughput, I'm optimizing every single input
[00:09.00] end`;

const LEVELS: LevelId[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];

describe('Song catalogue', () => {
  it('has unique ids and valid YouTube / LRCLIB ids', () => {
    expect(new Set(SONGS.map((s) => s.id)).size).toBe(SONGS.length);
    for (const s of SONGS) {
      expect(s.id, s.id).toMatch(/^[a-z0-9-]{2,64}$/);
      expect(s.youtubeId, s.id).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(Number.isInteger(s.lrclibId) && s.lrclibId > 0, s.id).toBe(true);
      expect(GENRES.some((g) => g.id === s.genre), s.id).toBe(true);
    }
  });

  it('matches the server catalogue (same ids, genres, difficulty and length)', () => {
    const files = readdirSync('supabase/migrations').filter((f) => /_song_/.test(f));
    const sql = files.map((f) => readFileSync(`supabase/migrations/${f}`, 'utf8')).join('\n');
    const rows = [...sql.matchAll(/^\s+\('([a-z0-9-]+)', '([a-z]+)', (\d+), (\d+)\)/gm)];
    expect(rows).toHaveLength(SONGS.length);
    for (const s of SONGS) {
      const row = rows.find((r) => r[1] === s.id);
      expect(row, s.id).toBeTruthy();
      expect(row?.[2], s.id).toBe(s.genre);
      expect(Number(row?.[3]), s.id).toBe(songDifficulty(s).score);
      expect(Number(row?.[4]), s.id).toBe(Math.round(s.duration));
    }
    for (const l of LEVELS) expect(sql, l).toContain(`('${l}', ${LEVEL_RULES[l].maxGaps}, ${LEVEL_RULES[l].points})`);
  });

  it('Home shows the right number of songs', () => {
    const home = readFileSync('src/pages/DashboardPage.tsx', 'utf8');
    expect(home).toContain(`const SONG_COUNT = ${SONGS.length};`);
  });

  it('covers every genre and every difficulty tier', () => {
    for (const g of GENRES) expect(SONGS.some((s) => s.genre === g.id), g.id).toBe(true);
    for (const t of ['easy', 'medium', 'hard', 'expert']) expect(SONGS.some((s) => songDifficulty(s).tier === t), t).toBe(true);
  });

  it('rates slow ballads easier than rap (not only by vocabulary)', () => {
    const avg = (g: string) => {
      const l = SONGS.filter((s) => s.genre === g).map((s) => songDifficulty(s).score);
      return l.reduce((a, b) => a + b, 0) / l.length;
    };
    expect(avg('ballad')).toBeLessThan(avg('rock'));
    expect(avg('rock')).toBeLessThan(avg('rap'));
    // Same words, different delivery → different difficulty.
    const stats: LyricStats = { wps: 1.5, peakWps: 2.2, rareShare: 0.15, uniqueRatio: 0.3, slangPer100: 0.5, totalWords: 300 };
    expect(scoreDifficulty(stats, 'ballad').score).toBeLessThan(scoreDifficulty(stats, 'rap').score);
    expect(scoreDifficulty(stats, 'pop').score).toBeLessThan(scoreDifficulty({ ...stats, wps: 3.5, peakWps: 5 }, 'pop').score);
  });
});

describe('Lyrics analysis', () => {
  it('parses LRC timestamps and keeps contractions', () => {
    const l = parseLrc(SLOW);
    expect(l).toHaveLength(7);
    expect(l[0]).toEqual({ t: 5, text: 'I wake up early in the morning' });
    expect(l[4]?.text).toBe('');
    expect(words("Don't stop, nothin' ain't y'all")).toEqual(["don't", 'stop', "nothin'", "ain't", "y'all"]);
  });

  it('measures speed, vocabulary and slang', () => {
    const slow = analyzeLyrics(parseLrc(SLOW));
    const fast = analyzeLyrics(parseLrc(FAST));
    expect(slow.wps).toBeLessThan(2);
    expect(fast.wps).toBeGreaterThan(4);
    expect(fast.rareShare).toBeGreaterThan(slow.rareShare);
    expect(fast.slangPer100).toBeGreaterThan(slow.slangPer100);
    const a = scoreDifficulty(slow, 'ballad');
    const b = scoreDifficulty(fast, 'rap');
    expect(a.tier).toBe('easy');
    expect(b.tier).toBe('expert');
    expect(a.level).toBe('a1');
  });
});

describe('Fill-the-gap exercise', () => {
  const lines = parseLrc(SLOW + '\n' + SLOW.replace(/\[00:/g, '[01:'));

  for (const level of LEVELS) {
    it(`${level}: valid and repeatable`, () => {
      const ex = buildExercise(lines, level, 1234);
      expect(buildExercise(lines, level, 1234)).toEqual(ex);
      const rule = LEVEL_RULES[level];
      expect(ex.gaps.length).toBeGreaterThan(0);
      expect(ex.gaps.length).toBeLessThanOrEqual(rule.maxGaps);
      for (const g of ex.gaps) {
        expect(checkAnswer(g, g.answer)).toBe(true);
        expect(checkAnswer(g, g.answer.toUpperCase() + ' ')).toBe(true);
        expect(checkAnswer(g, '')).toBe(false);
        expect(checkAnswer(g, 'zzzz')).toBe(false);
        if (rule.mode === 'choice') {
          expect(g.options).toHaveLength(4);
          expect(g.options?.filter((o) => normalizeWord(o) === normalizeWord(g.answer))).toHaveLength(1);
          expect(new Set(g.options?.map(normalizeWord)).size).toBe(4);
        } else expect(g.options).toBeUndefined();
        expect(!!g.hint).toBe(rule.hint);
      }
      // The pieces of every line rebuild the original text.
      for (const l of ex.lines) {
        const text = l.pieces.map((p) => (p.kind === 'text' ? p.text : ex.gaps[p.gap]?.answer)).join('');
        expect(text).toBe(l.text);
        expect(l.end).toBeGreaterThan(l.t);
      }
    });
  }

  it('beginners get fewer gaps than advanced learners', () => {
    expect(buildExercise(lines, 'a1', 7).gaps.length).toBeLessThan(buildExercise(lines, 'c2', 7).gaps.length);
  });

  it("accepts -in' for -ing", () => {
    expect(checkAnswer({ index: 0, line: 0, answer: "runnin'" }, 'running')).toBe(true);
    expect(checkAnswer({ index: 0, line: 0, answer: "don't" }, 'dont')).toBe(true);
  });
});

describe('Helpers and security', () => {
  it('reads YouTube links', () => {
    expect(parseYouTubeId('https://www.youtube.com/watch?v=hLQl3WQQoQ0&t=3')).toBe('hLQl3WQQoQ0');
    expect(parseYouTubeId('https://youtu.be/hLQl3WQQoQ0')).toBe('hLQl3WQQoQ0');
    expect(parseYouTubeId('https://music.youtube.com/watch?v=hLQl3WQQoQ0')).toBe('hLQl3WQQoQ0');
    expect(parseYouTubeId('https://www.youtube.com/shorts/hLQl3WQQoQ0')).toBe('hLQl3WQQoQ0');
    expect(parseYouTubeId('hLQl3WQQoQ0')).toBe('hLQl3WQQoQ0');
    expect(parseYouTubeId('https://evil.example/watch?v=hLQl3WQQoQ0')).toBeNull();
    expect(parseYouTubeId('javascript:alert(1)')).toBeNull();
  });

  it('turns a YouTube title into a lyrics search', () => {
    expect(songQueryFromVideo('Adele - Hello (Official Music Video)', 'AdeleVEVO')).toMatchObject({ artist: 'Adele', track: 'Hello' });
    expect(songQueryFromVideo('Hello', 'Adele - Topic')).toMatchObject({ query: 'Adele Hello' });
    expect(songQueryFromVideo('Mark Ronson - Uptown Funk (Official Video) ft. Bruno Mars', 'Mark Ronson').track).toBe('Uptown Funk');
    expect(songQueryFromVideo('Imagine Dragons - Believer [Lyrics]', 'Some Lyrics Channel').query).toBe('Imagine Dragons Believer');
  });

  it('CSP allows only the music hosts it needs', () => {
    const vite = readFileSync('vite.config.ts', 'utf8');
    expect(vite).toContain("script-src 'self' 'wasm-unsafe-eval' https://www.youtube.com https://sdk.scdn.co");
    expect(vite).toContain('frame-src https://www.youtube-nocookie.com https://www.youtube.com https://sdk.scdn.co');
    expect(vite).toContain('https://lrclib.net https://accounts.spotify.com https://api.spotify.com');
  });

  it('never ships a Spotify client secret', () => {
    const src = readFileSync('src/modules/songs/spotify.ts', 'utf8');
    expect(src).not.toMatch(/client_secret/i);
    expect(src).toContain("code_challenge_method: 'S256'");
  });
});
