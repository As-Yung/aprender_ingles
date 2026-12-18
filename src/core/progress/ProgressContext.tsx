import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import type { SupabaseAuthService } from '../auth/supabaseAuthService';
import { review as srsReview, type SrsCard } from '../srs/leitner';
import { mediaKey, putMediaWord, type MediaKind, type MediaWord } from './mediaWords';
import { applyAnswer } from './misses';
import { bumpStreak, currentStreak, mergeStreak, previousDay } from './streak';
import { LocalProgressRepository, SupabaseProgressRepository } from './repositories';
import type { PlacementResult } from '../../modules/placement/placement';
import { emptyProgress, type MediaLevel, type ProgressData, type ProgressRepository } from './types';

interface ProgressState {
  data: ProgressData;
  markSection: (topicKey: string, section: string, score?: number) => void;
  reviewWord: (wordKey: string, correct: boolean) => void;
  getCard: (wordKey: string) => SrsCard | undefined;
  /** Registra un acierto/fallo solo en la lista de palabras falladas (sin tocar la repetición espaciada). */
  recordAnswer: (wordKey: string, correct: boolean) => void;
  /** Counts any finished activity (songs, scenes, games…) towards the day streak. */
  recordActivity: () => void;
  /** Saves the accuracy (0..100) of a finished song or scene, keeping the best per level. */
  recordMedia: (kind: 'song' | 'scene', id: string, level: MediaLevel, accuracy: number) => void;
  /**
   * A gap answered in a song or scene (solo or PvP): a miss turns the word into a Bug Hunt bug
   * (with its meaning and line); a right answer counts towards squashing it if it was already a bug.
   */
  recordMediaWord: (kind: MediaKind, word: MediaWord, correct: boolean) => void;
  /** Fills in the Spanish meaning of a media word found later (e.g. by the browser translator). */
  setMediaWordEs: (kind: MediaKind, term: string, es: string) => void;
  /** A streak freeze covered the missed days: the streak continues as if yesterday was active. */
  keepStreak: () => void;
  /** Saves a finished placement test (it counts towards the day streak). */
  recordPlacement: (result: PlacementResult) => void;
}

const ProgressContext = createContext<ProgressState | null>(null);

/** Applies today's activity to the streak (local time zone). */
function withActivity(d: ProgressData): ProgressData {
  const streak = bumpStreak(d.streak);
  return streak === d.streak ? d : { ...d, streak };
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { service, session } = useAuth();
  const [data, setData] = useState<ProgressData>(emptyProgress);
  const repoRef = useRef<ProgressRepository | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const userId = session?.aal === 'aal2' ? session.user.id : null;
  // Changes made before the saved progress arrives are queued and replayed on top of it,
  // so an early answer can't overwrite (and wipe) the stored streak and progress.
  const loadedRef = useRef(false);
  const pendingRef = useRef<((d: ProgressData) => ProgressData)[]>([]);

  useEffect(() => {
    loadedRef.current = false;
    pendingRef.current = [];
    if (!service || !userId) {
      setData(emptyProgress());
      return;
    }
    const repo: ProgressRepository =
      service.mode === 'supabase'
        ? new SupabaseProgressRepository((service as SupabaseAuthService).client)
        : new LocalProgressRepository();
    repoRef.current = repo;
    let cancelled = false;
    void repo
      .load(userId)
      .catch(() => emptyProgress())
      .then((loaded) => {
        if (cancelled) return;
        const queued = pendingRef.current;
        pendingRef.current = [];
        loadedRef.current = true;
        const next = queued.reduce((d, fn) => fn(d), loaded);
        setData(next);
        if (queued.length) void repo.save(userId, next).then(adoptSaved, () => undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [service, userId]);

  // The server may have joined our streak with another tab's/device's: show that number too.
  const adoptSaved = (saved: ProgressData) =>
    setData((d) => {
      const streak = mergeStreak(d.streak, saved.streak);
      return streak === d.streak || (streak.lastDay === d.streak.lastDay && streak.count === d.streak.count) ? d : { ...d, streak };
    });

  // Save waiting for its 800 ms debounce (null when nothing is pending).
  const pendingSave = useRef<(() => void) | null>(null);

  const persist = useCallback(
    (next: ProgressData) => {
      if (!userId || !repoRef.current) return;
      window.clearTimeout(saveTimer.current);
      const repo = repoRef.current;
      const run = () => {
        pendingSave.current = null;
        void repo.save(userId, next).then(adoptSaved, () => undefined);
      };
      pendingSave.current = run;
      saveTimer.current = window.setTimeout(run, 800);
    },
    [userId],
  );

  useEffect(() => {
    if (!userId) return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        // Closing the app or switching away right after an activity must not lose it.
        window.clearTimeout(saveTimer.current);
        pendingSave.current?.();
      } else if (loadedRef.current && !pendingSave.current && repoRef.current) {
        // Back to a tab left open (maybe since yesterday): pick up what other tabs/devices saved.
        const repo = repoRef.current;
        void repo.load(userId).then(
          (fresh) => {
            if (pendingSave.current) return; // something changed meanwhile: its save will merge
            setData((d) => ({ ...fresh, streak: mergeStreak(fresh.streak, d.streak) }));
          },
          () => undefined,
        );
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onVisibility);
    };
  }, [userId]);

  const update = useCallback(
    (fn: (d: ProgressData) => ProgressData) => {
      if (!loadedRef.current) {
        pendingRef.current.push(fn);
        setData((prev) => fn(prev));
        return;
      }
      setData((prev) => {
        const next = fn(prev);
        if (next !== prev) persist(next);
        return next;
      });
    },
    [persist],
  );

  const markSection = useCallback(
    (topicKey: string, section: string, score?: number) =>
      update((d) => {
        const prevSection = d.topics[topicKey]?.[section];
        const best = Math.max(prevSection?.score ?? 0, score ?? 0);
        return {
          ...d,
          streak: bumpStreak(d.streak),
          topics: {
            ...d.topics,
            [topicKey]: {
              ...d.topics[topicKey],
              [section]: {
                completed: true,
                score: score === undefined ? prevSection?.score : best,
                updatedAt: Date.now(),
              },
            },
          },
        };
      }),
    [update],
  );

  const reviewWord = useCallback(
    (wordKey: string, correct: boolean) =>
      update((d) => ({
        ...d,
        streak: bumpStreak(d.streak),
        srs: { ...d.srs, [wordKey]: srsReview(d.srs[wordKey], correct) },
        misses: applyAnswer(d.misses, wordKey, correct),
      })),
    [update],
  );

  const recordAnswer = useCallback(
    (wordKey: string, correct: boolean) =>
      update((d) => {
        const misses = applyAnswer(d.misses, wordKey, correct);
        return withActivity(misses === d.misses ? d : { ...d, misses });
      }),
    [update],
  );

  const recordActivity = useCallback(() => update(withActivity), [update]);

  const recordMediaWord = useCallback(
    (kind: MediaKind, word: MediaWord, correct: boolean) =>
      update((d) => {
        const key = mediaKey(kind, word.term);
        const misses = applyAnswer(d.misses, key, correct);
        if (misses === d.misses) return d;
        // Only a word that is (or just became) a bug needs its info stored.
        return { ...d, misses, mediaWords: putMediaWord(d.mediaWords, key, word, misses) };
      }),
    [update],
  );

  const setMediaWordEs = useCallback(
    (kind: MediaKind, term: string, es: string) =>
      update((d) => {
        const key = mediaKey(kind, term);
        const w = d.mediaWords[key];
        if (!w || w.es || !es.trim()) return d;
        return { ...d, mediaWords: { ...d.mediaWords, [key]: { ...w, es: es.trim().slice(0, 120) } } };
      }),
    [update],
  );

  const recordMedia = useCallback(
    (kind: 'song' | 'scene', id: string, level: MediaLevel, accuracy: number) =>
      update((d) => {
        const key = `${kind}:${id}`;
        const pct = Math.max(0, Math.min(100, Math.round(accuracy)));
        const prev = d.media[key] ?? {};
        if ((prev[level] ?? -1) >= pct) return d;
        return { ...d, media: { ...d.media, [key]: { ...prev, [level]: pct } } };
      }),
    [update],
  );

  const keepStreak = useCallback(
    () =>
      update((d) =>
        d.streak.count > 0 && currentStreak(d.streak) === 0 ? { ...d, streak: { ...d.streak, lastDay: previousDay() } } : d,
      ),
    [update],
  );

  const recordPlacement = useCallback(
    (result: PlacementResult) => update((d) => withActivity({ ...d, placement: result })),
    [update],
  );

  const getCard = useCallback((wordKey: string) => data.srs[wordKey], [data]);

  const value = useMemo(
    () => ({ data, markSection, reviewWord, getCard, recordAnswer, recordActivity, recordMedia, recordMediaWord, setMediaWordEs, keepStreak, recordPlacement }),
    [data, markSection, reviewWord, getCard, recordAnswer, recordActivity, recordMedia, recordMediaWord, setMediaWordEs, keepStreak, recordPlacement],
  );
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressState {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress debe usarse dentro de <ProgressProvider>');
  return ctx;
}
