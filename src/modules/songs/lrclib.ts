import { parseLrc, type LyricLine } from './difficulty';

/**
 * LRCLIB (https://lrclib.net): free, open database of synced lyrics. No key needed, CORS enabled.
 * Lyrics are fetched on demand and kept only in memory (never stored in the repo or our backend).
 */
const BASE = 'https://lrclib.net/api';
const HEADERS = { 'Lrclib-Client': 'TechTalkEnglish (https://github.com/As-Yung/aprender_ingles)' };

export interface LrclibRecord {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number;
  instrumental: boolean;
  syncedLyrics: string | null;
}

const cache = new Map<number, Promise<LrclibRecord>>();

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers: HEADERS, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (r.status === 429) throw new Error('The lyrics service is busy. Wait a few seconds and try again.');
  if (!r.ok) throw new Error('Could not load the lyrics.');
  return (await r.json()) as T;
}

export function getLyrics(id: number): Promise<LrclibRecord> {
  let p = cache.get(id);
  if (!p) {
    p = get<LrclibRecord>(`${BASE}/get/${encodeURIComponent(String(id))}`);
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}

export async function loadLines(id: number): Promise<LyricLine[]> {
  const rec = await getLyrics(id);
  if (!rec.syncedLyrics) throw new Error('This song has no synced lyrics.');
  return parseLrc(rec.syncedLyrics);
}

export async function searchLyrics(q: string, parts?: { artist: string; track: string }): Promise<LrclibRecord[]> {
  const query = q.trim().slice(0, 120);
  if (query.length < 2) return [];
  const lists = [await get<LrclibRecord[]>(`${BASE}/search?q=${encodeURIComponent(query)}`)];
  if (parts?.artist && parts.track) {
    const p = new URLSearchParams({ artist_name: parts.artist.slice(0, 80), track_name: parts.track.slice(0, 100) });
    lists.push(await get<LrclibRecord[]>(`${BASE}/search?${p}`).catch(() => []));
  }
  const seen = new Set<number>();
  return lists
    .flat()
    .filter((r) => r.syncedLyrics && !r.instrumental && !seen.has(r.id) && seen.add(r.id))
    .slice(0, 20);
}

/** Lyrics whose length matches the video (±3 s) first, then the closest ones. */
export function sortByDuration(list: LrclibRecord[], durationS: number): LrclibRecord[] {
  return [...list].sort((a, b) => Math.abs(a.duration - durationS) - Math.abs(b.duration - durationS));
}
export const sameLength = (r: LrclibRecord, durationS: number) => Math.abs(r.duration - durationS) <= 3;

/** Accepts a YouTube URL (watch, youtu.be, shorts, embed, music.youtube) or a bare video id. */
export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\.|^m\.|^music\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = u.pathname.slice(1, 12);
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/)?.[1] ?? null;
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Synced lyrics for a specific version (used with Spotify, whose length can differ from the video). */
export async function findLinesFor(artist: string, title: string, durationS: number): Promise<LyricLine[] | null> {
  const q = new URLSearchParams({ artist_name: artist, track_name: title, duration: String(Math.round(durationS)) });
  try {
    const rec = await get<LrclibRecord>(`${BASE}/get?${q}`);
    return rec.syncedLyrics ? parseLrc(rec.syncedLyrics) : null;
  } catch {
    return null;
  }
}
