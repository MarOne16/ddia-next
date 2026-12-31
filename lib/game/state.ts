/**
 * The shape of everything the game stores, its defaults, and a defensive reader that repairs
 * whatever it finds in storage instead of trusting it.
 */
import { GAME } from "./config.ts";
import { isDayKey, type DayKey } from "./dates.ts";

export type DayStats = {
  xp: number;
  /** Distinct questions answered (first answers or revisions) that day. */
  qs: string[];
  correct: number;
  quiz: number;
  improve: number;
  modules: number;
  maxCombo: number;
  replayXp: number;
};

export type Run = {
  id: string;
  at: string;
  timed: boolean;
  /** Writing time in ms, grading excluded. 0 for untimed runs. */
  ms: number;
  /** Cumulative ms when each question was submitted (timed runs). */
  splits: number[];
  scores: (number | null)[];
};

export type QuizRuns = { best: Run | null; bestTimed: Run | null; recent: Run[] };

export type Totals = {
  correct: number;
  excellent: number;
  perfectQuizzes: number;
  modulesCompleted: number;
  assessmentsCompleted: number;
  dailyGoals: number;
  ghostWins: number;
  fastRuns: number;
  bookOpens: number;
  challengesSent: number;
  bestCombo: number;
  bestStreak: number;
};

export type Settings = { sound: boolean; nickname: string; noticeDismissed: boolean };

export type GameState = {
  version: typeof GAME.version;
  xp: number;
  /** Best score per answered question, keyed "chapter/module/QUESTION_ID". null = answered without a score. */
  questions: Record<string, { best: number | null }>;
  /** Every reward ever granted, keyed by a stable id, so nothing is awarded twice. */
  ledger: Record<string, number>;
  combo: number;
  activeDays: DayKey[];
  days: Record<DayKey, DayStats>;
  totals: Totals;
  /** Chapters with at least one completed module. */
  chapters: string[];
  locales: string[];
  /** Badge id → ISO date it was earned. */
  badges: Record<string, string>;
  /** Practice runs per quiz, keyed "chapter/module". */
  runs: Record<string, QuizRuns>;
  settings: Settings;
  /** True once answers saved before gamification existed were credited. */
  backfilled: boolean;
};

export const emptyDay = (): DayStats => ({
  xp: 0,
  qs: [],
  correct: 0,
  quiz: 0,
  improve: 0,
  modules: 0,
  maxCombo: 0,
  replayXp: 0,
});

const emptyTotals = (): Totals => ({
  correct: 0,
  excellent: 0,
  perfectQuizzes: 0,
  modulesCompleted: 0,
  assessmentsCompleted: 0,
  dailyGoals: 0,
  ghostWins: 0,
  fastRuns: 0,
  bookOpens: 0,
  challengesSent: 0,
  bestCombo: 0,
  bestStreak: 0,
});

export const defaultState = (): GameState => ({
  version: GAME.version,
  xp: 0,
  questions: {},
  ledger: {},
  combo: 0,
  activeDays: [],
  days: {},
  totals: emptyTotals(),
  chapters: [],
  locales: [],
  badges: {},
  runs: {},
  settings: { sound: false, nickname: "", noticeDismissed: false },
  backfilled: false,
});

/* ── Validation ─────────────────────────────────────────────── */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const count = (v: unknown, max = 1e9) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), max) : 0;
const score = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5 ? v : null;
const shortString = (v: unknown, max = 200) => (typeof v === "string" && v.length <= max ? v : null);
const strings = (v: unknown, max = 200) =>
  Array.isArray(v) ? [...new Set(v.map((s) => shortString(s, max)).filter((s): s is string => s !== null))] : [];
const isIso = (v: unknown): v is string => typeof v === "string" && v.length <= 40 && !Number.isNaN(Date.parse(v));

function entries<T>(v: unknown, read: (value: unknown, key: string) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObj(v)) return out;
  for (const [k, raw] of Object.entries(v)) {
    if (k.length > 200 || k === "__proto__") continue;
    const value = read(raw, k);
    if (value !== null) out[k] = value;
  }
  return out;
}

function readDay(v: unknown): DayStats | null {
  if (!isObj(v)) return null;
  return {
    xp: count(v.xp),
    qs: strings(v.qs).slice(0, 500),
    correct: count(v.correct),
    quiz: count(v.quiz),
    improve: count(v.improve),
    modules: count(v.modules),
    maxCombo: count(v.maxCombo),
    replayXp: count(v.replayXp),
  };
}

export function readRun(v: unknown): Run | null {
  if (!isObj(v) || !shortString(v.id, 80) || !isIso(v.at) || !Array.isArray(v.scores) || v.scores.length > 50) return null;
  return {
    id: v.id as string,
    at: v.at,
    timed: v.timed === true,
    ms: count(v.ms, 864e5),
    splits: Array.isArray(v.splits) ? v.splits.slice(0, 50).map((s) => count(s, 864e5)) : [],
    scores: v.scores.map(score),
  };
}

function readRuns(v: unknown): QuizRuns | null {
  if (!isObj(v)) return null;
  return {
    best: readRun(v.best),
    bestTimed: readRun(v.bestTimed),
    recent: Array.isArray(v.recent)
      ? v.recent.map(readRun).filter((r): r is Run => r !== null).slice(-GAME.history.runsPerQuiz)
      : [],
  };
}

/** Turn anything (parsed JSON, or garbage) into a valid state. Bad fields fall back to defaults one by one. */
export function sanitize(raw: unknown): GameState {
  const base = defaultState();
  if (!isObj(raw)) return base;
  const totals = isObj(raw.totals) ? raw.totals : {};
  const settings = isObj(raw.settings) ? raw.settings : {};
  const nickname = typeof settings.nickname === "string" ? settings.nickname.slice(0, GAME.challenge.nicknameMax) : "";

  return {
    version: GAME.version,
    xp: count(raw.xp),
    questions: entries(raw.questions, (q) => (isObj(q) ? { best: score(q.best) } : null)),
    ledger: entries(raw.ledger, (x) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null)),
    combo: count(raw.combo, 1000),
    activeDays: strings(raw.activeDays).filter(isDayKey).sort().slice(-GAME.history.activeDays),
    days: entries(raw.days, (d, k) => (isDayKey(k) ? readDay(d) : null)),
    totals: Object.fromEntries(
      (Object.keys(base.totals) as (keyof Totals)[]).map((k) => [k, count(totals[k])]),
    ) as Totals,
    chapters: strings(raw.chapters, 40),
    locales: strings(raw.locales, 10),
    badges: entries(raw.badges, (at) => (isIso(at) ? at : null)),
    runs: entries(raw.runs, readRuns),
    settings: { sound: settings.sound === true, nickname, noticeDismissed: settings.noticeDismissed === true },
    backfilled: raw.backfilled === true,
  };
}

/**
 * Upgrade stored data from an older version. Version 1 is the first, so there is nothing to
 * upgrade yet: add `if (version === 1) { …; version = 2 }` steps here when the shape changes.
 * Data from a newer version than this code knows is still sanitized field by field.
 */
export function migrate(raw: unknown): GameState {
  if (!isObj(raw)) return defaultState();
  return sanitize(raw);
}
