/**
 * Word-by-word pronunciation check (pure, no DOM).
 *
 * The speech recognizer turns what the learner said into text. We line that text up with
 * the target sentence and mark every target word:
 *   - "ok":     the recognizer heard that word.
 *   - "close":  it heard something similar (e.g. "sink" for "think"): almost there.
 *   - "missed": it heard something different or nothing at all.
 */
export type WordStatus = 'ok' | 'close' | 'missed';

export interface WordResult {
  /** The word as written in the sentence (with its punctuation). */
  word: string;
  status: WordStatus;
  /** What the recognizer heard in its place, if anything. */
  heard?: string;
}

export interface PronunciationResult {
  words: WordResult[];
  /** 0..100. ok = 1 point, close = half a point. */
  score: number;
  /** Words the learner said that are not in the sentence. */
  extra: string[];
}

const NUMBERS: Record<string, string> = {
  '0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven',
  '8': 'eight', '9': 'nine', '10': 'ten', '11': 'eleven', '12': 'twelve', '13': 'thirteen', '14': 'fourteen',
  '15': 'fifteen', '16': 'sixteen', '17': 'seventeen', '18': 'eighteen', '19': 'nineteen', '20': 'twenty',
  '30': 'thirty', '40': 'forty', '50': 'fifty', '100': 'hundred',
};

/** Words that sound the same: the recognizer can't tell them apart, so either one counts. */
const SAME_SOUND: string[][] = [
  ['to', 'too', 'two'], ['for', 'four'], ['there', 'their', "they're"], ['your', "you're"], ['its', "it's"],
  ['right', 'write'], ['know', 'no'], ['knew', 'new'], ['hear', 'here'], ['by', 'buy', 'bye'], ['see', 'sea'],
  ['wait', 'weight'], ['week', 'weak'], ['one', 'won'], ['eight', 'ate'], ['whose', "who's"], ['ok', 'okay'],
  ['wifi', 'wi-fi'], ['email', 'e-mail'], ['whether', 'weather'], ['our', 'hour'],
  ['mail', 'male'], ['road', 'rode'], ['which', 'witch'],
];
const SOUND_KEY = new Map<string, string>();
for (const group of SAME_SOUND) for (const w of group) SOUND_KEY.set(w, group[0]!);

/** Lowercase, keep letters, digits and apostrophes. */
export function normWord(w: string): string {
  const s = w
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z0-9'-]+/g, '')
    .replace(/^['-]+|['-]+$/g, '');
  return NUMBERS[s] ?? s;
}

function key(w: string): string {
  const n = normWord(w);
  return SOUND_KEY.get(n) ?? n.replace(/['-]/g, '');
}

/** Splits a sentence into words, keeping the original spelling for display. */
export function splitWords(text: string): string[] {
  return text
    .replace(/[—–]/g, ' ')
    .split(/\s+/)
    .filter((w) => normWord(w) !== '');
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]!;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]!;
      prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length]!;
}

/** How alike two words are (0..1). Same sound = 1. */
export function wordSimilarity(a: string, b: string): number {
  const ka = key(a);
  const kb = key(b);
  if (!ka || !kb) return 0;
  if (ka === kb) return 1;
  return 1 - levenshtein(ka, kb) / Math.max(ka.length, kb.length);
}

const CLOSE = 0.6;

/** Lines up what was heard with the sentence and grades each word. */
export function scorePronunciation(target: string, heardText: string): PronunciationResult {
  const t = splitWords(target);
  const h = splitWords(heardText);
  const n = t.length;
  const m = h.length;
  // cost[i][j]: best cost to align t[0..i) with h[0..j). Skips cost 1; a pair costs 1 - similarity.
  const cost: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  const sim: number[][] = Array.from({ length: n }, (_, i) => h.map((hw) => wordSimilarity(t[i]!, hw)));
  for (let i = 0; i <= n; i++) cost[i]![0] = i;
  for (let j = 0; j <= m; j++) cost[0]![j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const s = sim[i - 1]![j - 1]!;
      // A pairing only makes sense when the words look somewhat alike; otherwise it is miss + extra.
      const pair = s >= 0.34 ? 1 - s : 2;
      cost[i]![j] = Math.min(cost[i - 1]![j]! + 1, cost[i]![j - 1]! + 1, cost[i - 1]![j - 1]! + pair);
    }
  }
  const words: WordResult[] = new Array<WordResult>(n);
  const extra: string[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const s = sim[i - 1]![j - 1]!;
      const pair = s >= 0.34 ? 1 - s : 2;
      if (Math.abs(cost[i]![j]! - (cost[i - 1]![j - 1]! + pair)) < 1e-9) {
        const status: WordStatus = s >= 0.999 ? 'ok' : s >= CLOSE ? 'close' : 'missed';
        words[i - 1] = { word: t[i - 1]!, status, heard: h[j - 1] };
        i--;
        j--;
        continue;
      }
    }
    if (i > 0 && (j === 0 || Math.abs(cost[i]![j]! - (cost[i - 1]![j]! + 1)) < 1e-9)) {
      words[i - 1] = { word: t[i - 1]!, status: 'missed' };
      i--;
    } else {
      extra.unshift(h[j - 1]!);
      j--;
    }
  }
  const points = words.reduce((p, w) => p + (w.status === 'ok' ? 1 : w.status === 'close' ? 0.5 : 0), 0);
  return { words, extra, score: n ? Math.round((points / n) * 100) : 0 };
}

/** Clean word for "listen to this word" and for the practice list. */
export function displayWord(w: string): string {
  return w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
}
