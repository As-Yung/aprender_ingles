import type { LevelId } from '../../content/types';
import { BANK, PLACEMENT_LEVELS, type PlacementQuestion } from './bank';

/**
 * Placement test rules. The test climbs level by level (A1 → C2): each stage asks
 * STAGE_SIZE questions of that level, and passing it (≥ STAGE_PASS right) opens the next one.
 * The learner is placed at the first level they don't pass (the one to study), or C2 if all pass.
 */
export const STAGE_SIZE = 5;
export const STAGE_PASS = 4;
/** Attempts kept in the history. */
export const HISTORY_MAX = 20;

/** A question as shown: options shuffled, with the right option's text. */
export interface ShownQuestion extends PlacementQuestion {
  shown: string[];
  correct: string;
}

export interface StageScore {
  level: LevelId;
  right: number;
  total: number;
}

export interface PlacementAttempt {
  level: LevelId;
  /** 0..100: right answers over questions asked. */
  pct: number;
  at: number;
}

export interface PlacementResult extends PlacementAttempt {
  stages: StageScore[];
  history: PlacementAttempt[];
}

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Picks STAGE_SIZE random questions of a level, with at least one listening question when possible. */
export function drawStage(level: LevelId, rnd: () => number = Math.random): ShownQuestion[] {
  const pool = shuffle(BANK[level], rnd);
  const listen = pool.find((x) => x.kind === 'listen');
  const rest = pool.filter((x) => x !== listen);
  const picked = shuffle([...(listen ? [listen] : []), ...rest.slice(0, STAGE_SIZE - (listen ? 1 : 0))], rnd);
  return picked.map((x) => ({ ...x, shown: shuffle(x.options, rnd), correct: x.options[0] }));
}

export const stagePassed = (s: StageScore) => s.right >= STAGE_PASS;

/** Next level to test, or null when the test is over. */
export function nextStage(stages: StageScore[]): LevelId | null {
  if (!stages.length) return PLACEMENT_LEVELS[0]!;
  const last = stages[stages.length - 1]!;
  if (!stagePassed(last)) return null;
  return PLACEMENT_LEVELS[PLACEMENT_LEVELS.indexOf(last.level) + 1] ?? null;
}

/** The level to study: the first stage not passed, or C2 when every stage was passed. */
export function placeLevel(stages: StageScore[]): LevelId {
  const failed = stages.find((s) => !stagePassed(s));
  if (failed) return failed.level;
  return stages.length ? stages[stages.length - 1]!.level : PLACEMENT_LEVELS[0]!;
}

/** Did the learner pass every level, including C2? */
export const passedAll = (stages: StageScore[]) => stages.length === PLACEMENT_LEVELS.length && stages.every(stagePassed);

export function buildResult(stages: StageScore[], previous: PlacementResult | undefined, at = Date.now()): PlacementResult {
  const right = stages.reduce((n, s) => n + s.right, 0);
  const total = stages.reduce((n, s) => n + s.total, 0);
  const attempt: PlacementAttempt = { level: placeLevel(stages), pct: total ? Math.round((right / total) * 100) : 0, at };
  return { ...attempt, stages, history: [attempt, ...(previous?.history ?? [])].slice(0, HISTORY_MAX) };
}

const isLevel = (v: unknown): v is LevelId => typeof v === 'string' && (PLACEMENT_LEVELS as string[]).includes(v);
const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : null);

function sanitizeAttempt(raw: unknown): PlacementAttempt | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const pct = num(r.pct, 100);
  const at = num(r.at, Number.MAX_SAFE_INTEGER);
  if (!isLevel(r.level) || pct === null || at === null) return null;
  return { level: r.level, pct, at };
}

/** Validates a stored placement result (progress data comes from outside). */
export function sanitizePlacement(raw: unknown): PlacementResult | undefined {
  const base = sanitizeAttempt(raw);
  if (!base) return undefined;
  const r = raw as Record<string, unknown>;
  const stages: StageScore[] = [];
  if (Array.isArray(r.stages)) {
    for (const s of r.stages.slice(0, PLACEMENT_LEVELS.length)) {
      if (!s || typeof s !== 'object') continue;
      const o = s as Record<string, unknown>;
      const total = num(o.total, 50);
      const right = num(o.right, total ?? 0);
      if (isLevel(o.level) && total !== null && right !== null) stages.push({ level: o.level, right, total });
    }
  }
  const history = Array.isArray(r.history)
    ? r.history
        .slice(0, HISTORY_MAX)
        .map(sanitizeAttempt)
        .filter((x): x is PlacementAttempt => !!x)
    : [];
  return { ...base, stages, history: history.length ? history : [base] };
}
