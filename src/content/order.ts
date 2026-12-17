import type { LevelId, Topic } from './types';

/**
 * Order of the lessons inside each level, from easier to harder (2026-12, to smooth
 * the difficulty curve). Each level from A2 up starts with its bridge lesson, which
 * reviews the previous level. Progress is stored by topic id, so reordering is safe.
 * A topic missing here goes to the end (content.test.ts checks that none is missing).
 */
export const TOPIC_ORDER: Record<LevelId, string[]> = {
  a1: ['greetings-to-be', 'numbers-time', 'family-people', 'home-office-there-is', 'abilities-can', 'daily-routine', 'tech-team-intro', 'server-room', 'safe-online-ai'],
  a2: ['bridge-to-a2', 'food-shopping', 'compare-gadgets', 'directions-city', 'health-advice', 'plans-going-to', 'past-simple', 'what-went-wrong', 'weekly-data-report', 'phishing-story'],
  b1: ['bridge-to-b1', 'travel-future', 'life-experiences', 'iot-project-plan', 'ai-at-work', 'setting-up-a-server', 'job-interview', 'rules-obligation', 'smart-cities', 'reported-speech'],
  b2: ['bridge-to-b2', 'phrasal-verbs-work', 'startups-negotiation', 'technology-passive', 'how-iot-works', 'data-pipeline', 'getting-things-done', 'conditionals', 'wishes-regrets', 'security-incident'],
  c1: ['bridge-to-c1', 'collocations', 'design-review', 'debating-hedging', 'past-deduction', 'responsible-ai', 'persuasive-presentations', 'leading-people', 'outage-postmortem', 'inversion-emphasis'],
  c2: ['bridge-to-c2', 'idioms-nuance', 'engineering-slang', 'irony-understatement', 'data-skepticism', 'security-mindset', 'storytelling', 'media-spin', 'academic-register', 'tech-ethics'],
};

export function inOrder(level: LevelId, topics: Topic[]): Topic[] {
  const order = TOPIC_ORDER[level];
  const rank = (t: Topic) => {
    const i = order.indexOf(t.id);
    return i < 0 ? order.length : i;
  };
  return [...topics].sort((a, b) => rank(a) - rank(b));
}
