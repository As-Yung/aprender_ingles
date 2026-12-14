import { baseForm, isBasic } from './basicWords';

/**
 * Song difficulty for listening practice. Vocabulary alone is not enough: a slow ballad and a
 * rap verse with the same words are very different to follow. The score (0–100) mixes:
 *   - speed: words per second while singing (from the synced-lyric timestamps) + fast peaks
 *   - vocabulary: share of words outside a basic ~900-word list, and how much the lyrics repeat
 *   - slang: informal forms (gonna, ain't, nothin', y'all…) per 100 words
 *   - genre & clarity: how clearly words are usually delivered (ballad → rap), adjustable per song
 */

export type Genre = 'ballad' | 'pop' | 'folk' | 'electronic' | 'rock' | 'funk' | 'hiphop' | 'rap';

export const GENRES: { id: Genre; label: string; emoji: string; es: string; clarity: number }[] = [
  { id: 'ballad', label: 'Ballad', emoji: '🕯️', es: 'Balada: lenta y pausada', clarity: 0 },
  { id: 'folk', label: 'Folk & acoustic', emoji: '🪕', es: 'Folk y acústico', clarity: 0.15 },
  { id: 'pop', label: 'Pop', emoji: '🎤', es: 'Pop', clarity: 0.25 },
  { id: 'electronic', label: 'Electronic', emoji: '🤖', es: 'Electrónica (voces con efectos)', clarity: 0.45 },
  { id: 'rock', label: 'Rock', emoji: '🎸', es: 'Rock: guitarras fuertes, a veces gritado', clarity: 0.5 },
  { id: 'funk', label: 'Funk & soul', emoji: '🕺', es: 'Funk y soul', clarity: 0.5 },
  { id: 'hiphop', label: 'Hip hop', emoji: '🧢', es: 'Hip hop: rápido y con jerga', clarity: 0.75 },
  { id: 'rap', label: 'Rap', emoji: '🔥', es: 'Rap: muy rápido, mucha jerga', clarity: 0.9 },
];

export const genreInfo = (g: Genre) => GENRES.find((x) => x.id === g) ?? GENRES[2]!;

export interface LyricLine {
  /** Start time in seconds. */
  t: number;
  text: string;
}

/** Parses LRC text ("[mm:ss.xx] words") into timed lines, sorted, without empty lines. */
export function parseLrc(lrc: string): LyricLine[] {
  const out: LyricLine[] = [];
  for (const raw of lrc.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g)];
    if (!stamps.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const s of stamps) {
      const t = Number(s[1]) * 60 + Number((s[2] ?? '').replace(':', '.'));
      if (Number.isFinite(t)) out.push({ t, text });
    }
  }
  out.sort((a, b) => a.t - b.t);
  // Keep empty lines only as "end markers" for the previous line (instrumental breaks).
  return out;
}

/** Words of a line, keeping contractions ("don't", "nothin'"). */
export function words(text: string): string[] {
  return (text.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)*'?/g) ?? []).map((w) =>
    w.endsWith("'") && !/in'$/.test(w) ? w.slice(0, -1) : w,
  );
}

const SLANG = new Set(
  `gonna wanna gotta ain't y'all ya yo lil cuz 'cause cause kinda sorta outta lemme gimme dunno tryna finna imma i'mma
   bout 'bout em 'em ma' homie homies dope fam bro bruh nah yup yep gal ol' ole hella shorty ride lit flex vibe vibin'
   thang nothin somethin' nothin' tho thru da tha dat dem dis wit boo dawg playa hustle hustlin' swag`.split(/\s+/),
);

export const isSlang = (w: string) => SLANG.has(w) || /^[a-z]{3,}in'$/.test(w);

export interface LyricStats {
  /** Average words per second while singing. */
  wps: number;
  /** 90th percentile of the per-line speed (fast passages). */
  peakWps: number;
  /** Share (0–1) of distinct words outside the basic list. */
  rareShare: number;
  /** Distinct / total words (low = very repetitive = easier). */
  uniqueRatio: number;
  /** Slang forms per 100 words. */
  slangPer100: number;
  totalWords: number;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

export function analyzeLyrics(lines: LyricLine[]): LyricStats {
  let sung = 0;
  let total = 0;
  const rates: number[] = [];
  const all: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const w = words(line.text);
    if (!w.length) continue;
    all.push(...w);
    const next = lines[i + 1]?.t;
    if (next === undefined) continue;
    // A line "lasts" until the next one, but long instrumental pauses don't count as singing.
    const dur = Math.min(next - line.t, w.length * 0.9 + 1.2);
    if (dur < 0.4) continue;
    sung += dur;
    total += w.length;
    rates.push(w.length / dur);
  }
  rates.sort((a, b) => a - b);
  const distinct = [...new Set(all.map(baseForm))];
  const rare = distinct.filter((w) => !isBasic(w) && !isSlang(w)).length;
  const slang = all.filter(isSlang).length;
  return {
    wps: round(sung ? total / sung : 0),
    peakWps: round(rates[Math.floor(rates.length * 0.9)] ?? rates[rates.length - 1] ?? 0),
    rareShare: round(distinct.length ? rare / distinct.length : 0),
    uniqueRatio: round(all.length ? distinct.length / all.length : 0),
    slangPer100: round(all.length ? (slang * 100) / all.length : 0, 1),
    totalWords: all.length,
  };
}

export interface DifficultyParts {
  speed: number;
  vocabulary: number;
  slang: number;
  delivery: number;
}

export interface Difficulty {
  /** 0 (very easy) – 100 (expert). */
  score: number;
  tier: Tier;
  /** Lowest CEFR level where the song is a good listening challenge. */
  level: 'a1' | 'a2' | 'b1' | 'b2' | 'c1' | 'c2';
  parts: DifficultyParts;
}

export type Tier = 'easy' | 'medium' | 'hard' | 'expert';

export const TIERS: Record<Tier, { label: string; emoji: string; es: string }> = {
  easy: { label: 'Easy', emoji: '🟢', es: 'Fácil: lenta y clara' },
  medium: { label: 'Medium', emoji: '🟡', es: 'Media' },
  hard: { label: 'Hard', emoji: '🟠', es: 'Difícil: rápida o con palabras poco comunes' },
  expert: { label: 'Expert', emoji: '🔴', es: 'Experto: muy rápida y con mucha jerga' },
};

/**
 * @param clarity optional per-song override (0 = crystal clear, 1 = mumbled / heavy effects / strong accent).
 *                Defaults to the genre's typical value.
 */
export function scoreDifficulty(stats: LyricStats, genre: Genre, clarity?: number): Difficulty {
  const parts: DifficultyParts = {
    speed: clamp01((stats.wps - 1.3) / 2.7) * 0.75 + clamp01((stats.peakWps - 2) / 4) * 0.25,
    vocabulary: clamp01((stats.rareShare - 0.1) / 0.35) * 0.8 + clamp01((stats.uniqueRatio - 0.2) / 0.45) * 0.2,
    slang: clamp01(stats.slangPer100 / 5),
    delivery: clamp01((genreInfo(genre).clarity + (clarity ?? genreInfo(genre).clarity)) / 2),
  };
  const raw = 100 * (0.38 * parts.speed + 0.24 * parts.vocabulary + 0.14 * parts.slang + 0.24 * parts.delivery);
  const score = Math.round(Math.max(0, Math.min(100, raw)));
  return {
    score,
    tier: tierFor(score),
    level: score < 18 ? 'a1' : score < 30 ? 'a2' : score < 42 ? 'b1' : score < 55 ? 'b2' : score < 68 ? 'c1' : 'c2',
    parts: {
      speed: round(parts.speed),
      vocabulary: round(parts.vocabulary),
      slang: round(parts.slang),
      delivery: round(parts.delivery),
    },
  };
}

export const tierFor = (score: number): Tier => (score < 25 ? 'easy' : score < 45 ? 'medium' : score < 66 ? 'hard' : 'expert');
