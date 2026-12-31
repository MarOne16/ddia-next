/**
 * The practice league: the learner against simulated bots, reset every Monday.
 * Bots are deterministic (seeded by the week) and are always presented as bots, never as people.
 */
import { GAME } from "./config.ts";
import { addDays, weekDays, type DayKey } from "./dates.ts";
import { hash, seeded } from "./quests.ts";
import type { GameState } from "./state.ts";

/** Bot names are puns on the book's ideas, so nobody mistakes them for real learners. */
export const BOT_NAMES = ["Raft", "Paxos", "Merkle", "Bloom", "Gossip", "Lamport", "Vector", "Quorum", "Shardy Jr"] as const;

export type LeagueRow = { id: string; name: string; xp: number; bot: boolean; you: boolean };

export function weekXp(state: GameState, monday: DayKey): number {
  return weekDays(monday).reduce((sum, d) => sum + (state.days[d]?.xp ?? 0), 0);
}

export const dailyXp = (state: GameState, monday: DayKey) => weekDays(monday).map((d) => state.days[d]?.xp ?? 0);

/**
 * Standings at a moment of the week. Each bot aims for a share of a reference (last week's XP,
 * or a default for newcomers) and earns it along its own curve as the week goes by.
 */
export function standings(state: GameState, monday: DayKey, elapsed: number, youName: string): LeagueRow[] {
  const lastWeek = weekXp(state, addDays(monday, -7));
  const reference = Math.max(GAME.league.defaultTarget, lastWeek);
  const random = seeded(hash(`league:${monday}`));
  const { bots, minFactor, maxFactor } = GAME.league;
  const t = Math.min(1, Math.max(0, elapsed));

  const rows: LeagueRow[] = BOT_NAMES.slice(0, bots).map((name, i) => {
    const factor = minFactor + ((maxFactor - minFactor) * (i + random())) / bots;
    const pace = 0.7 + random() * 0.6; // <1 starts fast, >1 finishes strong
    return { id: `bot-${i}`, name, xp: Math.round(reference * factor * t ** pace), bot: true, you: false };
  });
  rows.push({ id: "you", name: youName, xp: weekXp(state, monday), bot: false, you: true });
  // Ties go to the learner.
  return rows.sort((a, b) => b.xp - a.xp || Number(b.you) - Number(a.you));
}
