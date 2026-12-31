import { GAME } from "./config.ts";
import type { Run } from "./state.ts";

export type RunSummary = { correct: number; scored: number; avg: number | null; ms: number; timed: boolean };

export function summarizeRun(run: Pick<Run, "scores" | "ms" | "timed">): RunSummary {
  const scored = run.scores.filter((s): s is number => s !== null);
  return {
    correct: scored.filter((s) => s >= GAME.scoring.correctScore).length,
    scored: scored.length,
    avg: scored.length ? Math.round((scored.reduce((a, b) => a + b, 0) / scored.length) * 10) / 10 : null,
    ms: run.ms,
    timed: run.timed,
  };
}

/**
 * Compare a run with an opponent (the learner's ghost, or a friend's challenge).
 * More correct answers wins; then a higher average; then, when both are timed, the faster run.
 */
export function compareRuns(a: RunSummary, b: RunSummary): "win" | "lose" | "tie" {
  if (a.correct !== b.correct) return a.correct > b.correct ? "win" : "lose";
  const avgA = a.avg ?? 0;
  const avgB = b.avg ?? 0;
  if (avgA !== avgB) return avgA > avgB ? "win" : "lose";
  if (a.timed && b.timed && a.ms !== b.ms) return a.ms < b.ms ? "win" : "lose";
  return "tie";
}

/** A timed run where every question was answered correctly, fast enough. */
export function isFastRun(run: Run): boolean {
  if (!run.timed || !run.scores.length) return false;
  const allCorrect = run.scores.every((s) => s !== null && s >= GAME.scoring.correctScore);
  return allCorrect && run.ms <= GAME.race.fastSecondsPerQuestion * 1000 * run.scores.length;
}
