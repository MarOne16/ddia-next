import { GAME } from "./config.ts";

/** XP needed to go from `level` to `level + 1`. Grows geometrically, rounded to 5. */
export function levelCost(level: number): number {
  const { base, growth } = GAME.levels;
  return Math.round((base * growth ** (level - 1)) / 5) * 5;
}

/** Total XP needed to reach `level` (level 1 needs 0). */
export function xpForLevel(level: number): number {
  let total = 0;
  for (let l = 1; l < level; l++) total += levelCost(l);
  return total;
}

export type LevelInfo = {
  level: number;
  /** XP earned inside the current level. */
  into: number;
  /** XP the current level takes in total. */
  span: number;
  /** 0–100. */
  pct: number;
};

export function levelInfo(xp: number): LevelInfo {
  let level = 1;
  let floor = 0;
  while (xp >= floor + levelCost(level)) {
    floor += levelCost(level);
    level += 1;
  }
  const span = levelCost(level);
  const into = xp - floor;
  return { level, into, span, pct: Math.floor((into / span) * 100) };
}

/** Index into the translated title list; the last title is kept for every higher level. */
export const titleIndex = (level: number, titleCount: number) => Math.min(level, titleCount) - 1;
