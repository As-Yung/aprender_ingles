import type { LevelId } from '../../content/types';
import { readJson, writeJson } from '../../core/security/storage';

/** Per-device conveniences for song practice (no secrets). */
const LEVEL_KEY = 'songs.level';
const OFFSET_KEY = 'songs.offsets';
const EXPLICIT_KEY = 'songs.explicit';
const LEVELS: LevelId[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];

export function readSongLevel(): LevelId {
  const v = readJson<unknown>('local', LEVEL_KEY, 'a2');
  return LEVELS.includes(v as LevelId) ? (v as LevelId) : 'a2';
}
export const writeSongLevel = (l: LevelId) => writeJson('local', LEVEL_KEY, l);

/** Lyric sync correction in seconds (per song), clamped to ±5 s. */
/** Lyrics sync range: official videos can have long intros, so allow up to 3 minutes. */
export const MAX_OFFSET = 180;
const clampOffset = (v: number) => Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, v));

export function readOffset(songId: string): number {
  const all = readJson<Record<string, number>>('local', OFFSET_KEY, {});
  const v = Number(all?.[songId] ?? 0);
  return Number.isFinite(v) ? clampOffset(v) : 0;
}
export function writeOffset(songId: string, v: number): void {
  const all = readJson<Record<string, number>>('local', OFFSET_KEY, {});
  writeJson('local', OFFSET_KEY, { ...(all && typeof all === 'object' ? all : {}), [songId]: clampOffset(v) });
}

export const readShowExplicit = () => readJson<unknown>('local', EXPLICIT_KEY, false) === true;
export const writeShowExplicit = (v: boolean) => writeJson('local', EXPLICIT_KEY, v);
