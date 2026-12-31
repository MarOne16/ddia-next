/** The shape of saved answers (key "ddia-progress-v1") and a reader that repairs bad data. Pure: no React, no storage. */
import type { GradeResult } from "../types";

export type SavedAnswer = GradeResult & { answer: string; answeredAt: string };

export type ProgressState = {
  version: 1;
  answers: Record<string, SavedAnswer>;
  days: string[]; // YYYY-MM-DD dates with activity, for the streak
};

export const EMPTY_PROGRESS: ProgressState = { version: 1, answers: {}, days: [] };

/** Keep only well-formed answers; anything else in storage is dropped instead of crashing a page. */
export function readProgress(raw: unknown): ProgressState {
  if (typeof raw !== "object" || raw === null || (raw as { version?: unknown }).version !== 1) return EMPTY_PROGRESS;
  const { answers, days } = raw as { answers?: unknown; days?: unknown };
  const out: Record<string, SavedAnswer> = {};
  if (typeof answers === "object" && answers !== null) {
    for (const [key, a] of Object.entries(answers as Record<string, unknown>)) {
      if (typeof a !== "object" || a === null) continue;
      const v = a as Record<string, unknown>;
      if (typeof v.answer !== "string" || typeof v.answeredAt !== "string") continue;
      const score = typeof v.score === "number" && v.score >= 1 && v.score <= 5 ? Math.round(v.score) : null;
      const list = (x: unknown) => (Array.isArray(x) ? x.filter((i): i is string => typeof i === "string") : []);
      out[key] = {
        score,
        answer: v.answer,
        answeredAt: v.answeredAt,
        feedback: typeof v.feedback === "string" ? v.feedback : "",
        strengths: list(v.strengths),
        keyMissing: list(v.keyMissing),
        fallbackUsed: v.fallbackUsed === true,
        warning: typeof v.warning === "string" ? v.warning : null,
        correctAnswer: typeof v.correctAnswer === "string" ? v.correctAnswer : "",
      };
    }
  }
  const dayList = Array.isArray(days) ? days.filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) : [];
  return { version: 1, answers: out, days: dayList };
}

