import { isDue, isLearned, isMasteredCard, type SrsCard } from '../srs/leitner';

/**
 * Conteo de vocabulario (reutilizable por la sección Words, el inicio y los exámenes).
 * Las claves de progress.srs son `${levelId}/${topicId}/${term}`; `prefix` filtra por
 * nivel ('a1/') o por lección ('a1/greetings-to-be/').
 */
export interface VocabStats {
  /** Palabras con tarjeta (vistas al menos una vez). */
  studied: number;
  /** En caja >= LEARNED_BOX (ver isLearned). */
  learned: number;
  /** En la caja máxima. */
  mastered: number;
  /** Tarjetas que tocan repasar ahora. */
  due: number;
}

export function vocabStats(srs: Record<string, SrsCard>, prefix = '', now = Date.now()): VocabStats {
  const s: VocabStats = { studied: 0, learned: 0, mastered: 0, due: 0 };
  for (const [key, card] of Object.entries(srs)) {
    if (prefix && !key.startsWith(prefix)) continue;
    s.studied++;
    if (isLearned(card)) s.learned++;
    if (isMasteredCard(card)) s.mastered++;
    if (isDue(card, now)) s.due++;
  }
  return s;
}

/** Palabras aprendidas de una lista concreta de términos (p. ej. el vocabulario de una lección). */
export function countLearned(srs: Record<string, SrsCard>, topicKey: string, terms: string[]): number {
  return terms.filter((t) => isLearned(srs[`${topicKey}/${t}`])).length;
}
