import { readJson, writeJson } from '../../core/security/storage';

const KEY = 'ai.books.progress';

export interface BookProgress {
  /** Chapters (index) listened to the end or marked as finished. */
  done: number[];
  /** Where the learner stopped: chapter and sentence index inside it. */
  chapter: number;
  sentence: number;
}

type Store = Record<string, BookProgress>;

const read = (): Store => {
  const s = readJson<Store>('local', KEY, {});
  return s && typeof s === 'object' ? s : {};
};

export function getBookProgress(id: string): BookProgress {
  const p = read()[id];
  return {
    done: Array.isArray(p?.done) ? p.done.filter((n) => Number.isInteger(n)) : [],
    chapter: Number.isInteger(p?.chapter) ? p!.chapter : 0,
    sentence: Number.isInteger(p?.sentence) ? p!.sentence : 0,
  };
}

export function saveBookProgress(id: string, patch: Partial<BookProgress>): BookProgress {
  const all = read();
  const next = { ...getBookProgress(id), ...patch };
  next.done = [...new Set(next.done)].sort((a, b) => a - b);
  all[id] = next;
  writeJson('local', KEY, all);
  return next;
}
