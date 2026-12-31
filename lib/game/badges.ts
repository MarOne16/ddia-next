import { BADGES, type BadgeMetric } from "./config.ts";
import type { GameState } from "./state.ts";

export type Badge = (typeof BADGES)[number];

export function metricValue(state: GameState, metric: BadgeMetric): number {
  const t = state.totals;
  switch (metric) {
    case "chaptersTouched":
      return state.chapters.length;
    case "locales":
      return state.locales.length;
    default:
      return t[metric];
  }
}

export type BadgeStatus = Badge & { earnedAt: string | null; progress: number; pct: number };

/** Every badge with its progress, earned ones included. */
export function badgeStatuses(state: GameState): BadgeStatus[] {
  return BADGES.map((b) => {
    const progress = Math.min(b.target, metricValue(state, b.metric));
    return { ...b, earnedAt: state.badges[b.id] ?? null, progress, pct: Math.floor((progress / b.target) * 100) };
  });
}

/** Badges whose target is met but that aren't recorded as earned yet. */
export const newlyEarned = (state: GameState): Badge[] =>
  BADGES.filter((b) => !state.badges[b.id] && metricValue(state, b.metric) >= b.target);
