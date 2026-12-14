import type { ReactNode } from 'react';
import type { LevelId } from '../../content/types';
import type { useSongRun } from '../songs/api';

/**
 * What the song/scene player needs to run as one side of a ranked PvP match:
 * the level and seed chosen by the server (both players get the same gaps),
 * a run object that sends each answer to the match instead of the solo leaderboard,
 * and the live panel (rival progress, emotes, give up) shown above the exercise.
 */
export interface DuelBinding {
  level: LevelId;
  seed: number;
  run: ReturnType<typeof useSongRun>;
  panel: ReactNode;
}
