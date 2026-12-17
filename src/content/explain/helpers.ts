import type { Explainer } from '../types';

/**
 * Compact way to write an “Explained simply” card (plain Spanish, no jargon).
 * ex(idea, compare, when[], steps[[tip, en, es]], examples[[en, es, why]], mistakes[[wrong, right, why]], remember)
 */
export const ex = (
  idea: string,
  compare: string,
  when: string[],
  steps: [string, string, string][],
  examples: [string, string, string][],
  mistakes: [string, string, string][],
  remember: string,
): Explainer => ({
  idea,
  compare,
  when,
  steps: steps.map(([tip, en, es]) => ({ tip, en, es })),
  examples: examples.map(([en, es, why]) => ({ en, es, why })),
  mistakes: mistakes.map(([wrong, right, why]) => ({ wrong, right, why })),
  remember,
});
