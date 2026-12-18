import type { Level, Topic } from '../../content/types';
import type { DrillPhrase } from './PronunciationDrill';

const MAX_WORDS = 14;

function short(p: DrillPhrase): boolean {
  const n = p.en.trim().split(/\s+/).length;
  return n >= 2 && n <= MAX_WORDS;
}

function uniq(list: DrillPhrase[]): DrillPhrase[] {
  const seen = new Set<string>();
  return list.filter((p) => {
    const k = p.en.trim().toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Phrases of one lesson to say out loud: vocabulary examples + useful phrases. */
export function topicPhrases(topic: Topic, count = 8): DrillPhrase[] {
  const examples = topic.vocabulary.map((v) => ({ en: v.example, es: v.exampleEs })).filter(short);
  const useful = topic.conversation.usefulPhrases.map((p) => ({ en: p.en, es: p.es })).filter(short);
  const lines = topic.conversation.lines.map((l) => ({ en: l.en, es: l.es })).filter(short);
  return uniq([...examples.slice(0, 5), ...useful.slice(0, 3), ...lines]).slice(0, count);
}

/** Every phrase of a level that fits the drill. */
export function levelPhrases(level: Level): DrillPhrase[] {
  return uniq(
    level.topics.flatMap((t) => [
      ...t.vocabulary.map((v) => ({ en: v.example, es: v.exampleEs })),
      ...t.conversation.usefulPhrases.map((p) => ({ en: p.en, es: p.es })),
      ...t.conversation.lines.map((l) => ({ en: l.en, es: l.es })),
    ]).filter(short),
  );
}

/** Random pick without repeats. */
export function pick<T>(list: T[], n: number, rand: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a.slice(0, n);
}
