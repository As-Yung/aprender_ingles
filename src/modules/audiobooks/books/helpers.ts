import type { BookSentence } from '../types';

/** Paragraph from [english, spanish] pairs. */
export const p = (...pairs: [string, string][]): BookSentence[] => pairs.map(([en, es]) => ({ en, es }));
