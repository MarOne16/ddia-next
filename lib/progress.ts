"use client";

import { useSyncExternalStore } from "react";
import type { ChapterNav, GradeResult, ModuleSummary } from "./types";

/* Progress lives in localStorage: no database, nothing to set up. */

export type SavedAnswer = GradeResult & { answer: string; answeredAt: string };

export type ProgressState = {
  version: 1;
  answers: Record<string, SavedAnswer>;
  days: string[]; // YYYY-MM-DD dates with activity, for the streak
};

const KEY = "ddia-progress-v1";
const EMPTY: ProgressState = { version: 1, answers: {}, days: [] };

let state: ProgressState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (parsed?.version === 1) state = parsed;
  } catch {
    state = EMPTY;
  }
}

function commit(next: ProgressState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: keep the in-memory copy */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    loaded = false;
    load();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Returns null during server render and hydration, then the saved progress. */
export function useProgress(): ProgressState | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => null,
  );
}

export const answerKey = (chapterId: string, moduleId: string, questionId: string) =>
  `${chapterId}/${moduleId}/${questionId}`;

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time

export function saveAnswer(key: string, saved: SavedAnswer) {
  load();
  const day = today();
  commit({
    ...state,
    answers: { ...state.answers, [key]: saved },
    days: state.days.includes(day) ? state.days : [...state.days, day],
  });
}

export function resetProgress() {
  commit(EMPTY);
}

/* ── Derived stats ─────────────────────────────────────────── */

export function moduleStats(p: ProgressState | null, m: ModuleSummary) {
  const saved = p ? m.questionIds.map((q) => p.answers[answerKey(m.chapterId, m.id, q)]).filter(Boolean) : [];
  const scores = saved.map((s) => s.score).filter((s): s is number => s !== null);
  const total = m.questionIds.length;
  return {
    answered: saved.length,
    total,
    pct: total ? Math.round((saved.length / total) * 100) : 0,
    complete: total > 0 && saved.length >= total,
    avgScore: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
  };
}

export function chapterStats(p: ProgressState | null, modules: ModuleSummary[]) {
  const per = modules.map((m) => moduleStats(p, m));
  const answered = per.reduce((a, s) => a + s.answered, 0);
  const total = per.reduce((a, s) => a + s.total, 0);
  return {
    answered,
    total,
    pct: total ? Math.round((answered / total) * 100) : 0,
    completedModules: per.filter((s) => s.complete).length,
    moduleCount: modules.length,
  };
}

export function overallStats(p: ProgressState | null, nav: ChapterNav[]) {
  return chapterStats(
    p,
    nav.flatMap((c) => c.modules),
  );
}

export function streak(p: ProgressState | null): number {
  if (!p?.days.length) return 0;
  const days = new Set(p.days);
  const cursor = new Date();
  // A streak survives until the end of the day after the last activity.
  if (!days.has(cursor.toLocaleDateString("en-CA"))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (days.has(cursor.toLocaleDateString("en-CA"))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}
