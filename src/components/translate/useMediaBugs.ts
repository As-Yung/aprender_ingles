import { useCallback, useEffect } from 'react';
import type { MediaKind } from '../../core/progress/mediaWords';
import { useProgress } from '../../core/progress/ProgressContext';
import { buildDict, lookup, type Dict } from '../../modules/audiobooks/dictionary';
import { loadVocabDict } from './TapTranslate';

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

/**
 * Fills in the Spanish of song/scene bugs saved without it (older bugs, or the translator wasn't ready
 * when the word was missed): dictionary first (common words + course vocabulary), then the browser's
 * built-in translator. Each word is tried once per page; what is found is saved, so it shows everywhere.
 */
export function useFillMediaMeanings() {
  const { data, setMediaWordEs } = useProgress();
  const missing = Object.entries(data.mediaWords).filter(([, w]) => !w.es);
  const sig = missing.map(([k]) => k).join('|');
  useEffect(() => {
    if (!sig) return;
    let alive = true;
    const todo = missing.filter(([k]) => !tried.has(k));
    todo.forEach(([k]) => tried.add(k));
    void loadVocabDict().then(async (vocab) => {
      const dict = buildDict(vocab);
      const rest: [MediaKind, string][] = [];
      for (const [key, w] of todo) {
        const kind = key.split('/')[1] as MediaKind;
        const es = lookup(dict, w.term)?.es;
        if (es) setMediaWordEs(kind, w.term, es);
        else rest.push([kind, w.term]);
      }
      if (!rest.length) return;
      const { quickTranslate } = await import('../../modules/audiobooks/ai/client');
      for (const [kind, term] of rest) {
        if (!alive) return;
        const t = await quickTranslate(term).catch(() => null);
        if (t) setMediaWordEs(kind, term, t);
      }
    });
    return () => {
      alive = false;
    };
  }, [sig, setMediaWordEs]);
}

const tried = new Set<string>();

/** On-demand Spanish for one word (tap on a card): built-in translator, else the in-browser model. */
export async function translateWord(term: string): Promise<string | null> {
  const m = await import('../../modules/audiobooks/ai/client');
  const quick = await m.quickTranslate(term);
  if (quick) return quick;
  if (!m.aiSupported()) return null;
  const [es] = await m.translateToSpanish([term]);
  return es?.trim() || null;
}
