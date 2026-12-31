import { test } from "node:test";
import assert from "node:assert/strict";
import { GAME } from "../lib/game/config.ts";
import { levelCost, levelInfo, titleIndex, xpForLevel } from "../lib/game/levels.ts";

test("level 2 costs the configured base XP", () => {
  assert.equal(levelCost(1), GAME.levels.base);
  assert.equal(levelInfo(0).level, 1);
  assert.equal(levelInfo(GAME.levels.base - 1).level, 1);
  assert.equal(levelInfo(GAME.levels.base).level, 2);
});

test("each level costs more than the one before", () => {
  for (let l = 1; l < 30; l++) assert.ok(levelCost(l + 1) > levelCost(l), `level ${l + 1}`);
});

test("levelInfo reports progress inside the level", () => {
  const start = xpForLevel(4);
  const info = levelInfo(start + 10);
  assert.equal(info.level, 4);
  assert.equal(info.into, 10);
  assert.equal(info.span, levelCost(4));
  assert.ok(info.pct >= 0 && info.pct < 100);
});

test("levels past the title list keep the last title", () => {
  assert.equal(titleIndex(1, 5), 0);
  assert.equal(titleIndex(5, 5), 4);
  assert.equal(titleIndex(40, 5), 4);
});
