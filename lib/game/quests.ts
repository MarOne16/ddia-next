import { GAME, QUEST_POOL, type QuestKind } from "./config.ts";
import type { DayKey } from "./dates.ts";
import type { DayStats } from "./state.ts";

export type Quest = (typeof QUEST_POOL)[number];

/** A small string hash (FNV-1a) to seed the daily pick. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic pseudo-random numbers in [0, 1) from a seed (mulberry32). */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The day's quests: the same for everyone on the same date, at most one per kind. */
export function questsFor(day: DayKey): Quest[] {
  const random = seeded(hash(`quests:${day}`));
  const pool = [...QUEST_POOL];
  const picked: Quest[] = [];
  const kinds = new Set<QuestKind>();
  while (picked.length < GAME.daily.questsPerDay && pool.length) {
    const [quest] = pool.splice(Math.floor(random() * pool.length), 1);
    if (kinds.has(quest.kind)) continue;
    kinds.add(quest.kind);
    picked.push(quest);
  }
  return picked;
}

export function questProgress(quest: Quest, day: DayStats): number {
  const value: Record<QuestKind, number> = {
    answers: day.qs.length,
    correct: day.correct,
    combo: day.maxCombo,
    xp: day.xp,
    module: day.modules,
    quiz: day.quiz,
    improve: day.improve,
  };
  return Math.min(quest.target, value[quest.kind]);
}

export const questLedgerId = (day: DayKey, questId: string) => `quest:${day}:${questId}`;
