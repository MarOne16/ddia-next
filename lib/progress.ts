"use client";

import { useSyncExternalStore } from "react";
import { createLocalStore } from "./storage/local";
import { EMPTY_PROGRESS as EMPTY, readProgress, type ProgressState, type SavedAnswer } from "./storage/progress-data";
import type { ChapterNav, ModuleSummary } from "./types";

/* Progress lives in localStorage: no database, nothing to set up. */

export type { ProgressState, SavedAnswer } from "./storage/progress-data";

export const progressStore = createLocalStore<ProgressState>({
  key: "ddia-progress-v1",
  defaults: () => EMPTY,
  read: readProgress,
});

let state: ProgressState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  state = progressStore.load();
}

function commit(next: ProgressState) {
  state = next;
  progressStore.save(next); // storage full or blocked: the in-memory copy is kept
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const off = progressStore.onExternalChange(() => {
    loaded = false;
    load();
    listener();
  });
  return () => {
    listeners.delete(listener);
    off();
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
  progressStore.reset();
  commit(EMPTY);
}

/** Replace all progress, e.g. after importing a backup. */
export function replaceProgress(next: ProgressState) {
  commit(readProgress(next));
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
