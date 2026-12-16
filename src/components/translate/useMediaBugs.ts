import { useCallback } from 'react';
import type { MediaKind } from '../../core/progress/mediaWords';
import { useProgress } from '../../core/progress/ProgressContext';
import { lookup, type Dict } from '../../modules/audiobooks/dictionary';

/**
 * Sends each answered gap of a song/scene (solo or PvP) to Bug Hunt.
 * The meaning comes from the tap-to-translate dictionary; if it has none, the browser's built-in
 * translator (Chrome/Edge) fills it in a moment later. Without either, Bug Hunt still works with the line.
 */
export function useMediaBugs(kind: MediaKind, source: string, dict: Dict) {
  const { recordMediaWord, setMediaWordEs } = useProgress();
  return useCallback(
    (term: string, line: string, correct: boolean) => {
      if (!term.trim()) return;
      const es = lookup(dict, term)?.es ?? '';
      recordMediaWord(kind, { term, es, line, source }, correct);
      if (!correct && !es) {
        void import('../../modules/audiobooks/ai/client')
          .then((m) => m.quickTranslate(term))
          .then((t) => t && setMediaWordEs(kind, term, t))
          .catch(() => undefined);
      }
    },
    [kind, source, dict, recordMediaWord, setMediaWordEs],
  );
}
