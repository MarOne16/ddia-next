import { test } from "node:test";
import assert from "node:assert/strict";
import { BADGES } from "../lib/game/config.ts";
import { badgeStatuses } from "../lib/game/badges.ts";
import { applyEvent } from "../lib/game/engine.ts";
import { defaultState } from "../lib/game/state.ts";
import { at, mod } from "./helpers.ts";

test("there are at least 12 badges covering all four categories, with unique ids", () => {
  assert.ok(BADGES.length >= 12);
  assert.equal(new Set(BADGES.map((b) => b.id)).size, BADGES.length);
  for (const c of ["consistency", "mastery", "speed", "exploration"]) {
    assert.ok(BADGES.filter((b) => b.category === c).length >= 3, c);
  }
});

test("locked badges show progress toward their target", () => {
  const s = defaultState();
  s.totals.correct = 10;
  const b = badgeStatuses(s).find((x) => x.id === "correct-25")!;
  assert.equal(b.earnedAt, null);
  assert.equal(b.progress, 10);
  assert.equal(b.pct, 40);
});

test("a badge is earned when its target is met, exactly once", () => {
  let s = defaultState();
  const r1 = applyEvent(s, { type: "answer", module: mod(), questionId: "QUESTION_1", score: 5 }, at("2026-12-16"));
  assert.ok(r1.rewards.some((r) => r.type === "badge" && r.badgeId === "first-excellent"));
  s = r1.state;
  const r2 = applyEvent(s, { type: "answer", module: mod(), questionId: "QUESTION_2", score: 5 }, at("2026-12-16"));
  assert.ok(!r2.rewards.some((r) => r.type === "badge" && r.badgeId === "first-excellent"));
  assert.ok(r2.state.badges["first-excellent"]);
});

test("streak badges follow the date", () => {
  let s = defaultState();
  const m = mod("01", "chapter-01", { questionIds: ["A", "B", "C"], quizIds: [] });
  ["2026-12-14", "2026-12-15", "2026-12-16"].forEach((d, i) => {
    s = applyEvent(s, { type: "answer", module: m, questionId: m.questionIds[i], score: null }, at(d)).state;
  });
  assert.equal(s.totals.bestStreak, 3);
  assert.ok(s.badges["streak-3"]);
});

test("exploration: locales and book opens", () => {
  let s = defaultState();
  s = applyEvent(s, { type: "locale", locale: "en" }, at("2026-12-16")).state;
  const same = applyEvent(s, { type: "locale", locale: "en" }, at("2026-12-16"));
  assert.equal(same.state, s);
  s = applyEvent(s, { type: "locale", locale: "ar" }, at("2026-12-16")).state;
  assert.ok(s.badges["polyglot"]);
  for (let i = 0; i < 5; i++) s = applyEvent(s, { type: "bookOpen" }, at("2026-12-16")).state;
  assert.ok(s.badges["book-5"]);
});
