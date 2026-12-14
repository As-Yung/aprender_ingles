import type { LevelId } from '../../content/types';
import { readJson, writeJson } from '../../core/security/storage';

/** Per-device conveniences for Scene Practice (no secrets). */
const LEVEL_KEY = 'scenes.level';
const LEVELS: LevelId[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];

export function readSceneLevel(): LevelId {
  const v = readJson<unknown>('local', LEVEL_KEY, 'a2');
  return LEVELS.includes(v as LevelId) ? (v as LevelId) : 'a2';
}
export const writeSceneLevel = (l: LevelId) => writeJson('local', LEVEL_KEY, l);

/** "Subtitles" switch for watching (the official YouTube captions). On by default. */
const SUBS_KEY = 'scenes.subtitles';
export const readSceneSubtitles = (): boolean => readJson<unknown>('local', SUBS_KEY, true) !== false;
export const writeSceneSubtitles = (on: boolean) => writeJson('local', SUBS_KEY, on);
