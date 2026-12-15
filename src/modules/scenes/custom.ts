import { readJson, writeJson } from '../../core/security/storage';
import type { Scene } from './catalog';
import { SCENE_GENRES, type SceneGenre, type SceneLine } from './difficulty';

/**
 * 🔗 "Your own video" for Scene Practice (practice only, not ranked).
 *
 * The learner pastes a YouTube link and the video's transcript (YouTube's "Show transcript" text,
 * or an .srt/.vtt subtitle file). We turn it into timed lines, skip the channel intro, and let them
 * pick the part to practice. Everything stays on this device (localStorage): the transcript is never
 * sent to our server or stored in the repo.
 */
export const CUSTOM_ID = 'libre';
/** Longest excerpt (s) and number of lines a custom scene can have. */
export const MAX_EXCERPT = 180;
export const MAX_LINES = 40;
/** Default excerpt length when we pick it automatically. */
const TARGET_EXCERPT = 50;

export interface CustomScene {
  youtubeId: string;
  title: string;
  channel: string;
  /** Video length in seconds (0 = unknown). */
  duration: number;
  genre: SceneGenre;
  /** Every line of the transcript (times as pasted). */
  lines: SceneLine[];
  /** Chosen excerpt: first and last line (inclusive). */
  from: number;
  to: number;
  /** Seconds added to every time, when the subtitles come from another cut of the video. */
  offset: number;
}

const KEY = 'scenes.custom';

const TIME = /^[[(]?((?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)[\])]?/;
const ARROW = /^((?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)\s*-->/;
/** "5 seconds", "1 minute, 5 seconds", "1 minuto y 5 segundos": screen-reader labels YouTube copies along with the time. */
const SPOKEN_TIME = /^(\d+\s*(seconds?|minutes?|hours?|segundos?|minutos?|horas?)[,\sy]*)+$/i;
/** Sound tags that are not speech: [Music], (applause), ♪♪. */
const NOISE = /\[[^\]]*\]|\((?:music|applause|laughter|laughs|cheering|inaudible|silence|música|aplausos|risas)[^)]*\)|♪+|<[^>]+>/gi;

export function toSeconds(stamp: string): number {
  const parts = stamp.replace(',', '.').split(':').map(Number);
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

function cleanText(s: string): string {
  return s
    .replace(NOISE, ' ')
    .replace(/^\s*(>>|-|–|—)\s*/, '')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    // Last, so "&amp;quot;" becomes "&quot;" (not '"'): each entity is decoded only once.
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

/**
 * Reads a transcript in any of the common shapes:
 * - YouTube "Show transcript" copy: "0:05" on one line and the text below (or "0:05 text" on one line).
 * - SRT / WebVTT: "00:00:05,000 --> 00:00:07,000" followed by the text.
 * Lines without speech ([Music]…) are dropped. Returns lines sorted by time.
 */
export function parseTranscript(raw: string): SceneLine[] {
  const out: SceneLine[] = [];
  let t: number | null = null;
  let buf: string[] = [];
  const flush = () => {
    if (t !== null) {
      const text = cleanText(buf.join(' '));
      if (/[a-zA-Z]/.test(text)) out.push({ t, text });
    }
    buf = [];
  };
  const rows = raw.replace(/\r/g, '').split('\n').slice(0, 20000);
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!.trim();
    if (!row || /^WEBVTT/i.test(row) || /^(NOTE|STYLE|Kind:|Language:)/.test(row)) continue;
    // SRT cue numbers ("12" right before a "-->" line).
    if (/^\d+$/.test(row) && ARROW.test(rows[i + 1]?.trim() ?? '')) continue;
    const arrow = row.match(ARROW);
    if (arrow) {
      flush();
      t = toSeconds(arrow[1]!);
      continue;
    }
    const m = row.match(TIME);
    if (m && (row.length === m[0].length || /^[\s·:\-–]/.test(row.slice(m[0].length)))) {
      flush();
      t = toSeconds(m[1]!);
      const rest = row.slice(m[0].length).replace(/^[\s·:\-–]+/, '');
      if (rest) buf.push(rest);
      continue;
    }
    if (SPOKEN_TIME.test(row)) continue;
    if (t !== null) buf.push(row);
  }
  flush();
  out.sort((a, b) => a.t - b.t);
  // Auto captions repeat the same text in two cues: keep one.
  return out.filter((l, i) => i === 0 || l.text !== out[i - 1]!.text || l.t - out[i - 1]!.t > 3);
}

/** Things channel hosts say before (or after) the real scene. */
const INTRO =
  /\b(welcome (back )?to|subscribe|subscribed|my channel|our channel|this channel|in (this|today'?s) video|today we('re| are)?|hey (guys|everyone|everybody)|hi (guys|everyone|everybody)|what'?s up,? (guys|everyone)|before we (start|begin)|sponsor(ed)?|link in the description|hit the (like|bell)|like button|notification bell|let'?s (get started|dive in|begin|jump in)|patreon)\b/i;

export const looksLikeIntro = (text: string) => INTRO.test(text);

/** Is the transcript in English? (Most words should be common English words.) */
const COMMON = new Set(
  'the you i to a and it is that what of in me we he she they this my your be have do not no yes so but for on are was with just know can get go like all here there okay ok oh well right now don\'t it\'s i\'m you\'re'.split(
    ' ',
  ),
);
export function looksEnglish(lines: SceneLine[]): boolean {
  const words = lines
    .slice(0, 80)
    .flatMap((l) => l.text.toLowerCase().match(/[a-z']+/g) ?? []);
  if (words.length < 8) return true;
  return words.filter((w) => COMMON.has(w)).length / words.length >= 0.15;
}

/** When a line stops being said: the next line, or a few seconds later for the last one. */
export function lineEnd(lines: SceneLine[], i: number, duration = 0): number {
  const l = lines[i]!;
  const words = l.text.split(/\s+/).length;
  const guess = l.t + Math.min(6, 1 + words * 0.4);
  const next = lines[i + 1]?.t;
  const end = next !== undefined ? Math.min(next, guess + 2) : guess;
  return duration > 0 ? Math.min(end, duration) : end;
}

/**
 * Picks a good default excerpt: skips the channel's intro (lines that talk about the channel,
 * "subscribe", "in this video"… at the start) and takes about 50 s of dialogue from there.
 * Silent or music-only intros need nothing: lines only start when someone talks.
 */
export function suggestExcerpt(lines: SceneLine[]): { from: number; to: number; skipped: number } {
  if (!lines.length) return { from: 0, to: 0, skipped: 0 };
  let from = 0;
  // Intro talk lives in the first ~90 s: start after the last intro-looking line there.
  for (let i = 0; i < lines.length && lines[i]!.t < 90; i++) if (looksLikeIntro(lines[i]!.text)) from = i + 1;
  if (from >= lines.length) from = 0;
  const to = clampTo(lines, from, lastWithin(lines, from, TARGET_EXCERPT));
  return { from, to, skipped: from };
}

function lastWithin(lines: SceneLine[], from: number, seconds: number): number {
  let to = from;
  while (to + 1 < lines.length && lines[to + 1]!.t - lines[from]!.t <= seconds) to++;
  return to;
}

/** Keeps the excerpt inside the limits (≤ MAX_EXCERPT seconds, ≤ MAX_LINES lines). */
export function clampTo(lines: SceneLine[], from: number, to: number): number {
  let end = Math.max(from, Math.min(to, lines.length - 1, from + MAX_LINES - 1));
  while (end > from && lines[end]!.t - lines[from]!.t > MAX_EXCERPT) end--;
  return end;
}

export function readCustomScene(): CustomScene | null {
  const c = readJson<CustomScene | null>('local', KEY, null);
  if (!c || typeof c !== 'object' || !/^[A-Za-z0-9_-]{11}$/.test(String(c.youtubeId)) || !Array.isArray(c.lines) || !c.lines.length) return null;
  const lines = c.lines
    .filter((l) => l && typeof l.t === 'number' && Number.isFinite(l.t) && typeof l.text === 'string')
    .slice(0, 5000)
    .map((l) => ({ t: l.t, text: l.text.slice(0, 300) }));
  if (!lines.length) return null;
  const from = Math.max(0, Math.min(lines.length - 1, Math.floor(Number(c.from) || 0)));
  return {
    youtubeId: c.youtubeId,
    title: String(c.title ?? 'Your video').slice(0, 120),
    channel: String(c.channel ?? '').slice(0, 80),
    duration: Math.max(0, Number(c.duration) || 0),
    genre: SCENE_GENRES.some((g) => g.id === c.genre) ? c.genre : 'sitcom',
    lines,
    from,
    to: clampTo(lines, from, Math.floor(Number(c.to) || from)),
    offset: Math.max(-600, Math.min(600, Number(c.offset) || 0)),
  };
}
export const writeCustomScene = (c: CustomScene) => writeJson('local', KEY, c);

/** The playable scene: only the chosen lines, with the sync offset applied. */
export function customToScene(c: CustomScene): Scene {
  const all = c.lines.map((l) => ({ ...l, t: Math.max(0, l.t + c.offset) }));
  const lines = all.slice(c.from, c.to + 1);
  const start = Math.max(0, lines[0]!.t - 0.5);
  const end = lineEnd(all, c.to, c.duration) + 0.5;
  return {
    id: CUSTOM_ID,
    show: c.channel || 'YouTube',
    title: c.title,
    kind: 'movie',
    genre: c.genre,
    youtubeId: c.youtubeId,
    channel: c.channel || 'YouTube',
    start,
    end: c.duration > 0 ? Math.min(end, c.duration) : end,
    lines,
    phrases: [],
    // Unknown for any video: middle values.
    accent: 0.3,
    overlap: 0.3,
  };
}
