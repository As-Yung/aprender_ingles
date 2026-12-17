import type { Level, LevelId, VocabItem } from '../../content/types';
import { isDue, isLearned, isMasteredCard, sortForReview, type SrsCard } from '../../core/srs/leitner';
import { normalizeSentence } from '../../core/speech/speech';
import { shuffle, type Rng } from '../practice/generators';

/**
 * Lógica (sin React) de la sección "Words": aprender palabras nuevas del temario y
 * repasarlas con repetición espaciada (las tarjetas viven en progress.srs, la misma
 * clave `${levelId}/${topicId}/${term}` que usa el vocabulario de cada lección).
 */

export interface WordEntry {
  key: string;
  item: VocabItem;
  levelId: LevelId;
  levelName: string;
  topicId: string;
  topicTitle: string;
  /** Vocabulario del mismo tema (distractores). */
  topicVocab: VocabItem[];
}

export type WordStatus = 'new' | 'learning' | 'learned' | 'mastered';

export const STATUS_INFO: Record<WordStatus, { emoji: string; label: string }> = {
  new: { emoji: '🌱', label: 'New' },
  learning: { emoji: '📖', label: 'Learning' },
  learned: { emoji: '✅', label: 'Learned' },
  mastered: { emoji: '🏆', label: 'Mastered' },
};

export function wordStatus(card: SrsCard | undefined): WordStatus {
  if (!card) return 'new';
  if (isMasteredCard(card)) return 'mastered';
  if (isLearned(card)) return 'learned';
  return 'learning';
}

/** Todas las palabras del temario en orden de curso (nivel → tema → palabra), sin duplicados por clave. */
export function collectWords(levels: Level[]): WordEntry[] {
  const out: WordEntry[] = [];
  const seen = new Set<string>();
  for (const level of levels) {
    for (const topic of level.topics) {
      for (const item of topic.vocabulary) {
        const key = `${level.id}/${topic.id}/${item.term}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ key, item, levelId: level.id, levelName: level.name, topicId: topic.id, topicTitle: topic.title, topicVocab: topic.vocabulary });
      }
    }
  }
  return out;
}

/** Siguientes palabras nuevas (sin tarjeta) en orden de curso. Evita repetir el mismo término en una tanda. */
export function pickNew(words: WordEntry[], srs: Record<string, SrsCard>, levelId: LevelId | 'all', count: number): WordEntry[] {
  const out: WordEntry[] = [];
  const terms = new Set<string>();
  for (const w of words) {
    if (out.length >= count) break;
    if (levelId !== 'all' && w.levelId !== levelId) continue;
    if (srs[w.key] || terms.has(w.item.term.toLowerCase())) continue;
    terms.add(w.item.term.toLowerCase());
    out.push(w);
  }
  return out;
}

/** Palabras con tarjeta que tocan repasar ahora (las de caja más baja primero). */
export function pickDue(words: WordEntry[], srs: Record<string, SrsCard>, max = 20, now = Date.now()): WordEntry[] {
  const due = words.filter((w) => srs[w.key] && isDue(srs[w.key], now));
  return sortForReview(due, (w) => srs[w.key], now).slice(0, max);
}

export type PracticeScope = 'all' | 'learning' | 'learned';

export const PRACTICE_SCOPES: Record<PracticeScope, { emoji: string; label: string }> = {
  all: { emoji: '🔀', label: 'All seen words' },
  learning: { emoji: '📖', label: 'Still learning' },
  learned: { emoji: '✅', label: 'Learned' },
};

export const PRACTICE_SIZES = [10, 20, 30] as const;

/** Palabras ya vistas (con tarjeta) que encajan con el nivel y el filtro, para repasar cuando se quiera. */
export function seenWords(words: WordEntry[], srs: Record<string, SrsCard>, levelId: LevelId | 'all', scope: PracticeScope): WordEntry[] {
  return words.filter((w) => {
    const card = srs[w.key];
    if (!card) return false;
    if (levelId !== 'all' && w.levelId !== levelId) return false;
    if (scope === 'learning') return !isLearned(card);
    if (scope === 'learned') return isLearned(card);
    return true;
  });
}

/**
 * Práctica libre: mezcla al azar palabras ya vistas, aunque no toque repasarlas.
 * Evita repetir el mismo término en una tanda.
 */
export function pickPractice(candidates: WordEntry[], count: number, rng: Rng = Math.random): WordEntry[] {
  const out: WordEntry[] = [];
  const terms = new Set<string>();
  for (const w of shuffle(candidates, rng)) {
    if (out.length >= count) break;
    const t = w.item.term.toLowerCase();
    if (terms.has(t)) continue;
    terms.add(t);
    out.push(w);
  }
  return out;
}

/** Nivel sugerido: el del último tema que se practicó; si no hay, A1. */
export function suggestedLevel(topics: Record<string, Record<string, { updatedAt: number }>>): LevelId {
  let best: { id: string; at: number } | null = null;
  for (const [key, sections] of Object.entries(topics)) {
    const at = Math.max(0, ...Object.values(sections).map((s) => s.updatedAt || 0));
    if (!best || at > best.at) best = { id: key.split('/')[0] ?? 'a1', at };
  }
  const id = best?.id;
  return id === 'a1' || id === 'a2' || id === 'b1' || id === 'b2' || id === 'c1' || id === 'c2' ? id : 'a1';
}

// ---------------------------------------------------------------- preguntas

export type QuestionKind = 'meaning' | 'english' | 'listen' | 'type';

export const KIND_INFO: Record<QuestionKind, { emoji: string; label: string }> = {
  meaning: { emoji: '🔎', label: 'What does it mean?' },
  english: { emoji: '🇬🇧', label: 'Pick the English word' },
  listen: { emoji: '👂', label: 'Listen & pick' },
  type: { emoji: '⌨️', label: 'Type it in English' },
};

export interface WordQuestion {
  word: WordEntry;
  kind: QuestionKind;
  /** Opciones (texto) para preguntas de elección; vacías en 'type'. */
  options: string[];
  answer: string;
}

/** Tipo de pregunta según lo bien que se conoce la palabra: reconocer → recordar → escribir. */
export function kindFor(card: SrsCard | undefined, rng: Rng = Math.random): QuestionKind {
  const box = card?.box ?? 0;
  if (box <= 1) return 'meaning';
  if (box === 2) return rng() < 0.5 ? 'english' : 'listen';
  return rng() < 0.6 ? 'type' : 'listen';
}

export function buildQuestion(word: WordEntry, kind: QuestionKind, pool: WordEntry[], rng: Rng = Math.random): WordQuestion {
  const field = kind === 'meaning' ? 'es' : 'term';
  const answer = word.item[field];
  if (kind === 'type') return { word, kind, options: [], answer };
  const seen = new Set([answer.toLowerCase()]);
  const distractors: string[] = [];
  const candidates = [...shuffle(word.topicVocab, rng), ...shuffle(pool.map((p) => p.item), rng)];
  for (const c of candidates) {
    const text = c[field];
    if (distractors.length >= 3) break;
    if (seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    distractors.push(text);
  }
  return { word, kind, options: shuffle([answer, ...distractors], rng), answer };
}

export function isCorrect(q: WordQuestion, given: string): boolean {
  if (q.kind === 'type') return normalizeSentence(given) === normalizeSentence(q.answer);
  return given === q.answer;
}

// ---------------------------------------------------------------- meta diaria (local)

const GOAL_KEY = 'ai.words.goal';
const DAILY_KEY = 'ai.words.daily';
export const GOALS = [5, 10, 15, 20] as const;

const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function getGoal(): number {
  const n = Number(localStorage.getItem(GOAL_KEY));
  return (GOALS as readonly number[]).includes(n) ? n : 10;
}

export function setGoal(n: number): void {
  if ((GOALS as readonly number[]).includes(n)) localStorage.setItem(GOAL_KEY, String(n));
}

/** Palabras nuevas aprendidas hoy en este dispositivo. */
export function getLearnedToday(): number {
  try {
    const raw = JSON.parse(localStorage.getItem(DAILY_KEY) ?? 'null') as { day?: string; count?: number } | null;
    return raw && raw.day === today() && typeof raw.count === 'number' && raw.count >= 0 ? Math.floor(raw.count) : 0;
  } catch {
    return 0;
  }
}

export function addLearnedToday(n: number): number {
  const count = getLearnedToday() + Math.max(0, Math.floor(n));
  localStorage.setItem(DAILY_KEY, JSON.stringify({ day: today(), count }));
  return count;
}
