/**
 * The game rules as one pure reducer: (state, event, now) → (next state, rewards).
 * No React, no storage, no clock of its own, so every rule can be unit-tested.
 *
 * Idempotency: every reward is recorded in `state.ledger` under a stable id
 * ("correct:<question>", "module:<module>", "goal:<day>", …) and is never paid twice,
 * whatever the number of refreshes, double clicks or open tabs.
 */
import { GAME } from "./config.ts";
import { localDay, type DayKey } from "./dates.ts";
import { newlyEarned } from "./badges.ts";
import { levelInfo } from "./levels.ts";
import { questLedgerId, questProgress, questsFor } from "./quests.ts";
import { compareRuns, isFastRun, summarizeRun } from "./runs.ts";
import { emptyDay, type GameState, type Run } from "./state.ts";
import { longestRun, streakInfo } from "./streak.ts";

export type ModuleInfo = {
  chapterId: string;
  moduleId: string;
  questionIds: readonly string[];
  /** Questions of the 🧪 quiz (or every question of a final assessment). */
  quizIds: readonly string[];
  isAssessment: boolean;
};

export type GameEvent =
  | { type: "answer"; module: ModuleInfo; questionId: string; score: number | null }
  | { type: "run"; module: ModuleInfo; run: Run }
  | { type: "bookOpen" }
  | { type: "locale"; locale: string }
  | { type: "challengeSent" };

export type Reward =
  | { type: "correct"; xp: number; revision: boolean }
  | { type: "combo"; xp: number; combo: number }
  | { type: "mistake"; combo: number }
  | { type: "module"; xp: number }
  | { type: "perfect"; xp: number }
  | { type: "dailyGoal"; xp: number }
  | { type: "quest"; xp: number; questId: string }
  | { type: "badge"; xp: number; badgeId: string }
  | { type: "replay"; xp: number }
  | { type: "level"; level: number };

export type Options = {
  /** Crediting answers saved before gamification existed: no combo, quests or daily goal. */
  backfill?: boolean;
};

export const moduleKey = (m: Pick<ModuleInfo, "chapterId" | "moduleId">) => `${m.chapterId}/${m.moduleId}`;
export const questionKey = (m: Pick<ModuleInfo, "chapterId" | "moduleId">, questionId: string) =>
  `${moduleKey(m)}/${questionId}`;

/** Deep enough copy for the reducer to mutate freely. */
function clone(s: GameState): GameState {
  return structuredClone(s);
}

export function applyEvent(prev: GameState, event: GameEvent, now: Date, opts: Options = {}) {
  const state = clone(prev);
  const rewards: Reward[] = [];
  const today = localDay(now);
  const levelBefore = levelInfo(state.xp).level;

  const day = (state.days[today] ??= emptyDay());
  const award = (id: string, xp: number) => {
    if (id in state.ledger) return false;
    state.ledger[id] = xp;
    state.xp += xp;
    day.xp += xp;
    return true;
  };

  switch (event.type) {
    case "answer":
      onAnswer(state, event, day, award, rewards, opts);
      markActive(state, today);
      break;
    case "run":
      if (!onRun(state, event, day, award, rewards)) return { state: prev, rewards: [] };
      markActive(state, today);
      break;
    case "bookOpen":
      state.totals.bookOpens += 1;
      break;
    case "locale":
      if (state.locales.includes(event.locale)) return { state: prev, rewards: [] };
      state.locales.push(event.locale);
      break;
    case "challengeSent":
      state.totals.challengesSent += 1;
      break;
  }

  if (!opts.backfill) {
    if (day.qs.length >= GAME.daily.goalAnswers && award(`goal:${today}`, GAME.xp.dailyGoal)) {
      state.totals.dailyGoals += 1;
      rewards.push({ type: "dailyGoal", xp: GAME.xp.dailyGoal });
    }
    for (const quest of questsFor(today)) {
      if (questProgress(quest, day) >= quest.target && award(questLedgerId(today, quest.id), GAME.xp.quest)) {
        rewards.push({ type: "quest", xp: GAME.xp.quest, questId: quest.id });
      }
    }
  }

  for (const badge of newlyEarned(state)) {
    state.badges[badge.id] = now.toISOString();
    award(`badge:${badge.id}`, GAME.xp.badge);
    rewards.push({ type: "badge", xp: GAME.xp.badge, badgeId: badge.id });
  }

  const levelAfter = levelInfo(state.xp).level;
  if (levelAfter > levelBefore) rewards.push({ type: "level", level: levelAfter });

  prune(state, today);
  return { state, rewards };
}

type Award = (id: string, xp: number) => boolean;
type DayStats = GameState["days"][string];

function onAnswer(
  state: GameState,
  event: Extract<GameEvent, { type: "answer" }>,
  day: DayStats,
  award: Award,
  rewards: Reward[],
  opts: Options,
) {
  const { module, questionId, score } = event;
  const key = questionKey(module, questionId);
  const prevBest = state.questions[key]?.best ?? null;
  const answeredBefore = key in state.questions;
  const isQuiz = module.quizIds.includes(questionId);
  const correct = score !== null && score >= GAME.scoring.correctScore;

  if (!day.qs.includes(key)) {
    day.qs.push(key);
    if (isQuiz) day.quiz += 1;
  }
  if (answeredBefore && prevBest !== null && score !== null && score > prevBest) day.improve += 1;
  state.questions[key] = { best: prevBest === null ? score : score === null ? prevBest : Math.max(prevBest, score) };

  if (correct) {
    // A revision that fixes an earlier wrong answer earns less, so resubmitting isn't a farm.
    const revision = answeredBefore && prevBest !== null && prevBest < GAME.scoring.correctScore;
    const xp = revision ? Math.round(GAME.xp.correctAnswer * GAME.xp.revisionFactor) : GAME.xp.correctAnswer;
    if (award(`correct:${key}`, xp)) {
      state.totals.correct += 1;
      day.correct += 1;
      rewards.push({ type: "correct", xp, revision });
      if (!opts.backfill) {
        // The combo only grows on new correct answers, never on resubmitting one already rewarded.
        state.combo += 1;
        const bonus = Math.min((state.combo - 1) * GAME.combo.step, GAME.combo.maxBonus);
        if (bonus > 0 && award(`combo:${key}`, bonus)) rewards.push({ type: "combo", xp: bonus, combo: state.combo });
        state.totals.bestCombo = Math.max(state.totals.bestCombo, state.combo);
        day.maxCombo = Math.max(day.maxCombo, state.combo);
      }
    }
    if (score === 5 && award(`excellent:${key}`, 0)) state.totals.excellent += 1;
  } else if (score !== null && !opts.backfill) {
    // Gentle reset: a mistake keeps part of the combo.
    const kept = Math.floor(state.combo * GAME.combo.keepOnMistake);
    if (state.combo > 0) rewards.push({ type: "mistake", combo: kept });
    state.combo = kept;
  }

  const mKey = moduleKey(module);
  const complete = module.questionIds.length > 0 && module.questionIds.every((q) => questionKey(module, q) in state.questions);
  if (complete && award(`module:${mKey}`, GAME.xp.moduleCompleted)) {
    state.totals.modulesCompleted += 1;
    if (module.isAssessment) state.totals.assessmentsCompleted += 1;
    if (!state.chapters.includes(module.chapterId)) state.chapters.push(module.chapterId);
    day.modules += 1;
    rewards.push({ type: "module", xp: GAME.xp.moduleCompleted });
  }

  const perfect =
    module.quizIds.length > 0 &&
    module.quizIds.every((q) => state.questions[questionKey(module, q)]?.best === GAME.scoring.perfectScore);
  if (perfect && award(`perfect:${mKey}`, GAME.xp.perfectQuiz)) {
    state.totals.perfectQuizzes += 1;
    rewards.push({ type: "perfect", xp: GAME.xp.perfectQuiz });
  }
}

/** Returns false when the run was already recorded (a double submit). */
function onRun(
  state: GameState,
  event: Extract<GameEvent, { type: "run" }>,
  day: DayStats,
  award: Award,
  rewards: Reward[],
) {
  const mKey = moduleKey(event.module);
  const { run } = event;
  const runId = `run:${mKey}:${run.id}`;
  if (runId in state.ledger) return false;

  const record = (state.runs[mKey] ??= { best: null, bestTimed: null, recent: [] });
  const summary = summarizeRun(run);
  const ghost = run.timed ? record.bestTimed : record.best;
  if (run.timed && ghost && compareRuns(summary, summarizeRun(ghost)) === "win") state.totals.ghostWins += 1;
  if (isFastRun(run)) state.totals.fastRuns += 1;

  if (!record.best || compareRuns(summary, summarizeRun(record.best)) === "win") record.best = run;
  if (run.timed && (!record.bestTimed || compareRuns(summary, summarizeRun(record.bestTimed)) === "win")) {
    record.bestTimed = run;
  }
  record.recent = [...record.recent, run].slice(-GAME.history.runsPerQuiz);

  // Practice runs earn a little XP per correct answer, capped per day.
  const room = Math.max(0, GAME.xp.replayDailyCap - day.replayXp);
  const xp = Math.min(room, summary.correct * GAME.xp.replayCorrect);
  award(runId, xp);
  day.replayXp += xp;
  if (xp > 0) rewards.push({ type: "replay", xp });
  return true;
}

function markActive(state: GameState, today: DayKey) {
  if (!state.activeDays.includes(today)) {
    state.activeDays.push(today);
    state.activeDays.sort();
  }
  state.totals.bestStreak = Math.max(state.totals.bestStreak, streakInfo(state.activeDays, today).current);
}

function prune(state: GameState, today: DayKey) {
  const keepDays = Object.keys(state.days).sort().slice(-GAME.history.dayStatsDays);
  for (const d of Object.keys(state.days)) if (!keepDays.includes(d) && d !== today) delete state.days[d];
  state.activeDays = state.activeDays.slice(-GAME.history.activeDays);
}

/**
 * Credit answers that were saved before gamification existed, once.
 * Answers are replayed in the order they were given, on the day they were given.
 */
export function backfill(
  prev: GameState,
  answers: { key: string; score: number | null; answeredAt: string }[],
  modules: ModuleInfo[],
  activityDays: DayKey[],
): GameState {
  if (prev.backfilled) return prev;
  const byModule = new Map(modules.map((m) => [moduleKey(m), m]));
  let state = prev;
  const sorted = [...answers].sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
  for (const a of sorted) {
    const cut = a.key.lastIndexOf("/");
    const module = byModule.get(a.key.slice(0, cut));
    const at = new Date(a.answeredAt);
    if (!module || Number.isNaN(at.getTime())) continue;
    state = applyEvent(state, { type: "answer", module, questionId: a.key.slice(cut + 1), score: a.score }, at, {
      backfill: true,
    }).state;
  }
  state = clone(state);
  state.activeDays = [...new Set([...state.activeDays, ...activityDays])].sort();
  state.totals.bestStreak = Math.max(state.totals.bestStreak, longestRun(state.activeDays));
  for (const badge of newlyEarned(state)) {
    state.badges[badge.id] = new Date().toISOString();
    state.ledger[`badge:${badge.id}`] = GAME.xp.badge;
    state.xp += GAME.xp.badge;
  }
  state.backfilled = true;
  return state;
}
