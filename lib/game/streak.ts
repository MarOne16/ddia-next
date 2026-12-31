import { GAME } from "./config.ts";
import { addDays, weekStart, type DayKey } from "./dates.ts";

export type StreakInfo = {
  /** Days in the current streak, counting frozen days. */
  current: number;
  activeToday: boolean;
  /** Days a freeze covered in the current streak. */
  frozen: DayKey[];
  /** Freezes left for the week that contains `today`. */
  freezesLeft: number;
  /** True when yesterday was missed and today has no activity yet: the streak ends tonight. */
  atRisk: boolean;
};

/**
 * Pure streak calculation from the set of active days.
 *
 * - The streak survives until the end of the day after the last activity, so it doesn't drop
 *   to zero in the morning before the learner has studied.
 * - A missed day can be covered by a freeze, at most `freezesPerWeek` per Monday–Sunday week.
 *   Two missed days in a row always end the streak.
 * - Freezes are derived, not stored: the result only depends on the days and on today's date.
 */
export function streakInfo(activeDays: Iterable<DayKey>, today: DayKey): StreakInfo {
  const days = new Set(activeDays);
  const usedPerWeek = new Map<DayKey, number>();
  const frozen: DayKey[] = [];
  const canFreeze = (day: DayKey) => (usedPerWeek.get(weekStart(day)) ?? 0) < GAME.streak.freezesPerWeek;
  const freeze = (day: DayKey) => {
    usedPerWeek.set(weekStart(day), (usedPerWeek.get(weekStart(day)) ?? 0) + 1);
    frozen.push(day);
  };

  const activeToday = days.has(today);
  // Start counting from today if active, otherwise from yesterday (today isn't over yet).
  let cursor = activeToday ? today : addDays(today, -1);
  let current = 0;
  let atRisk = false;

  if (!activeToday && !days.has(cursor)) {
    // Yesterday was missed. The streak lives on only if a freeze covers yesterday and the day before was active.
    const before = addDays(cursor, -1);
    if (days.has(before) && canFreeze(cursor)) {
      freeze(cursor);
      current += 1;
      cursor = before;
      atRisk = true;
    } else {
      return { current: 0, activeToday, frozen: [], freezesLeft: freezesLeftFor(today, usedPerWeek), atRisk: false };
    }
  }

  while (true) {
    if (days.has(cursor)) {
      current += 1;
      cursor = addDays(cursor, -1);
      continue;
    }
    const before = addDays(cursor, -1);
    if (days.has(before) && canFreeze(cursor)) {
      freeze(cursor);
      current += 1;
      cursor = before;
      continue;
    }
    break;
  }

  return { current, activeToday, frozen, freezesLeft: freezesLeftFor(today, usedPerWeek), atRisk };
}

function freezesLeftFor(today: DayKey, used: Map<DayKey, number>) {
  return Math.max(0, GAME.streak.freezesPerWeek - (used.get(weekStart(today)) ?? 0));
}

/** Longest run of consecutive active days, without freezes (used when crediting old activity). */
export function longestRun(activeDays: Iterable<DayKey>): number {
  const sorted = [...new Set(activeDays)].sort();
  let best = 0;
  let run = 0;
  sorted.forEach((day, i) => {
    run = i > 0 && addDays(sorted[i - 1], 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}
