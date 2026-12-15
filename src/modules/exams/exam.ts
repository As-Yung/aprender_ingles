import type { LevelId, Question, Topic } from '../../content/types';
import type { MediaMap, ProgressData } from '../../core/progress/types';
import type { SrsCard } from '../../core/srs/leitner';
import { buildGaps, findGap, shuffle, type Rng } from '../practice/generators';
import { MODULES } from '../registry';
import { SCENES, sceneDifficulty, type Scene } from '../scenes/catalog';
import { SONGS, songDifficulty, type Song } from '../songs/catalog';

/**
 * Lesson exams. Each lesson has one exam made of five parts:
 *   🎵 pass one of the lesson's songs, 🎬 pass one of its scenes, 🎮 pass the lesson's games,
 *   🧠 learn most of the lesson's words, and then 📝 a final written test.
 * The final test unlocks only when the other four parts are passed.
 */
export const PASS = {
  /** % of gaps right in one song (played at the lesson's level or higher). */
  song: 70,
  /** % of gaps right in one scene. */
  scene: 70,
  /** Best score in each lesson game (Visual practice and Hands-on Lab). */
  games: 70,
  /** % of the lesson's words learned (spaced-repetition box 3 or more). */
  vocab: 80,
  /** % right in the final test. */
  test: 70,
} as const;

/** Section id where a passed exam is saved in progress.topics. Not a lesson module. */
export const EXAM_SECTION = 'examen';
/** Lesson games that count for the exam (only those the lesson has). */
export const EXAM_GAMES = ['practica', 'lab'] as const;
/** Songs/scenes offered per lesson. */
export const MEDIA_CHOICES = 3;

const ORDER: LevelId[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];
const rank = (l: LevelId) => ORDER.indexOf(l);

/** A word counts as learned once its spaced-repetition card reaches box 3 (two right answers in a row). */
export const isLearned = (card: SrsCard | undefined) => (card?.box ?? 0) >= 3;

/**
 * Picks the songs or scenes for one lesson: the ones rated at the lesson's level (or the closest
 * levels when there aren't enough), easiest first, spread so each lesson gets different ones.
 */
export function pickForLesson<T extends { id: string }>(
  items: readonly T[],
  info: (t: T) => { level: LevelId; score: number },
  level: LevelId,
  index: number,
  total: number,
  count = MEDIA_CHOICES,
): T[] {
  const dist = (t: T) => Math.abs(rank(info(t).level) - rank(level));
  const sorted = [...items].sort((a, b) => dist(a) - dist(b) || info(a).score - info(b).score || a.id.localeCompare(b.id));
  let pool = sorted.filter((t) => dist(t) === 0);
  if (pool.length < count * 2) pool = sorted.filter((t) => dist(t) <= 1);
  if (pool.length < count) pool = sorted;
  pool = [...pool].sort((a, b) => info(a).score - info(b).score || a.id.localeCompare(b.id));
  if (pool.length <= count) return pool;
  const start = Math.floor((Math.max(0, index) / Math.max(1, total)) * pool.length);
  const picked: T[] = [];
  for (let k = 0; picked.length < count && k < pool.length; k++) {
    const t = pool[(start + k) % pool.length]!;
    if (!picked.includes(t)) picked.push(t);
  }
  return picked;
}

export const lessonSongs = (level: LevelId, index: number, total: number): Song[] =>
  pickForLesson(
    SONGS.filter((s) => !s.explicit),
    (s) => songDifficulty(s),
    level,
    index,
    total,
  );

export const lessonScenes = (level: LevelId, index: number, total: number): Scene[] =>
  pickForLesson(SCENES, (s) => sceneDifficulty(s), level, index, total);

/** Best accuracy in a song/scene played at `level` or a harder level. */
export function bestAtLevel(media: MediaMap, key: string, level: LevelId): number {
  const r = media[key];
  if (!r) return 0;
  return Math.max(0, ...ORDER.filter((l) => rank(l) >= rank(level)).map((l) => r[l] ?? 0));
}

export interface PartStatus {
  passed: boolean;
  /** 0..100: how close the learner is. */
  progress: number;
}

export interface ExamStatus {
  songs: PartStatus & { items: { song: Song; best: number }[] };
  scenes: PartStatus & { items: { scene: Scene; best: number }[] };
  games: PartStatus & { items: { id: string; label: string; emoji: string; best: number }[] };
  vocab: PartStatus & { learned: number; total: number; needed: number };
  /** The four parts above are passed: the final test is open. */
  ready: boolean;
  /** Exam passed (final test done). */
  passed: boolean;
  /** Final test score when passed. */
  score?: number;
}

const mediaPart = <T>(items: { best: number }[], pass: number, extra: T) => {
  const best = Math.max(0, ...items.map((i) => i.best));
  return { passed: best >= pass, progress: Math.min(100, Math.round((best / pass) * 100)), ...extra };
};

export function examStatus(data: ProgressData, levelId: LevelId, topic: Topic, index: number, total: number): ExamStatus {
  const topicKey = `${levelId}/${topic.id}`;
  const sections = data.topics[topicKey] ?? {};

  const songItems = lessonSongs(levelId, index, total).map((song) => ({ song, best: bestAtLevel(data.media, `song:${song.id}`, levelId) }));
  const sceneItems = lessonScenes(levelId, index, total).map((scene) => ({
    scene,
    best: bestAtLevel(data.media, `scene:${scene.id}`, levelId),
  }));
  const songs = mediaPart(songItems, PASS.song, { items: songItems });
  const scenes = mediaPart(sceneItems, PASS.scene, { items: sceneItems });

  const gameItems = EXAM_GAMES.map((id) => MODULES.find((m) => m.id === id))
    .filter((m): m is (typeof MODULES)[number] => !!m && (!m.isAvailable || m.isAvailable(topic)))
    .map((m) => ({ id: m.id, label: m.label, emoji: m.emoji, best: sections[m.id]?.score ?? 0 }));
  const games: ExamStatus['games'] = {
    items: gameItems,
    passed: gameItems.every((g) => g.best >= PASS.games),
    progress: gameItems.length
      ? Math.round(gameItems.reduce((a, g) => a + Math.min(100, (g.best / PASS.games) * 100), 0) / gameItems.length)
      : 100,
  };

  const totalWords = topic.vocabulary.length;
  const learned = topic.vocabulary.filter((v) => isLearned(data.srs[`${topicKey}/${v.term}`])).length;
  const needed = Math.ceil((totalWords * PASS.vocab) / 100);
  const vocab: ExamStatus['vocab'] = {
    learned,
    total: totalWords,
    needed,
    passed: learned >= needed,
    progress: needed ? Math.min(100, Math.round((learned / needed) * 100)) : 100,
  };

  const exam = sections[EXAM_SECTION];
  return {
    songs,
    scenes,
    games,
    vocab,
    ready: songs.passed && scenes.passed && games.passed && vocab.passed,
    passed: !!exam?.completed,
    score: exam?.score,
  };
}

/** How many of the five parts are done (for lists). */
export const partsDone = (s: ExamStatus) =>
  [s.songs.passed, s.scenes.passed, s.games.passed, s.vocab.passed, s.passed].filter(Boolean).length;

/**
 * Final written test: fill-the-gap sentences, meaning (EN→ES and ES→EN) and the lesson's own
 * self-check questions. About 15 questions, all built from the lesson content.
 */
export function buildFinalTest(topic: Topic, rng: Rng = Math.random): Question[] {
  const vocab = topic.vocabulary;
  const qs: Question[] = [];
  const used = new Set<string>();

  for (const g of buildGaps(topic, 5, rng)) {
    used.add(g.item.term);
    qs.push({
      prompt: `Complete: ${g.before}_____${g.after}`,
      options: g.options,
      answer: g.options.indexOf(findGap(g.item.example, g.item.term)?.match ?? ''),
      explanation: `${g.item.example} (${g.item.exampleEs})`,
    });
  }

  const choose = (correct: string, pool: string[]) => {
    const options = shuffle([...new Set([correct, ...shuffle(pool.filter((p) => p !== correct), rng).slice(0, 3)])], rng);
    return { options, answer: options.indexOf(correct) };
  };
  const fresh = shuffle(
    vocab.filter((v) => !used.has(v.term)),
    rng,
  );
  const rest = fresh.length >= 7 ? fresh : shuffle(vocab, rng);
  for (const v of rest.slice(0, 4)) {
    qs.push({ prompt: `What does “${v.term}” mean?`, ...choose(v.es, vocab.map((x) => x.es)), explanation: v.example });
  }
  for (const v of rest.slice(4, 7)) {
    qs.push({ prompt: `How do you say “${v.es}” in English?`, ...choose(v.term, vocab.map((x) => x.term)), explanation: v.example });
  }
  qs.push(...shuffle(topic.quiz, rng).slice(0, 3));
  return qs.filter((q) => q.answer >= 0 && q.options.length >= 2);
}
