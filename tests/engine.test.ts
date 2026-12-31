import { test } from "node:test";
import assert from "node:assert/strict";
import { GAME } from "../lib/game/config.ts";
import { applyEvent, backfill, type GameEvent } from "../lib/game/engine.ts";
import { questsFor } from "../lib/game/quests.ts";
import { defaultState, type GameState, type Run } from "../lib/game/state.ts";
import { at, mod } from "./helpers.ts";

const X = GAME.xp;
const answer = (questionId: string, score: number | null, m = mod()): GameEvent => ({ type: "answer", module: m, questionId, score });

/** Apply events in order on one day and collect the rewards. */
function play(events: GameEvent[], start: GameState = defaultState(), when = at("2026-12-16")) {
  let state = start;
  const rewards = [];
  for (const e of events) {
    const r = applyEvent(state, e, when);
    state = r.state;
    rewards.push(...r.rewards);
  }
  return { state, rewards };
}

test("a correct answer earns XP once; resubmitting it earns nothing", () => {
  const first = play([answer("QUESTION_1", 4)]);
  assert.equal(first.state.xp, X.correctAnswer);
  const again = play([answer("QUESTION_1", 4)], first.state);
  assert.equal(again.state.xp, X.correctAnswer, "no XP for replaying a rewarded question");
  const better = play([answer("QUESTION_1", 5)], again.state);
  assert.ok(!better.rewards.some((r) => r.type === "correct"));
  assert.equal(better.state.questions["chapter-01/01/QUESTION_1"].best, 5);
});

test("a wrong answer earns no XP, and a later correct revision earns reduced XP", () => {
  const wrong = play([answer("QUESTION_1", 2)]);
  assert.equal(wrong.state.xp, 0);
  const fixed = play([answer("QUESTION_1", 4)], wrong.state);
  assert.equal(fixed.state.xp, Math.round(X.correctAnswer * X.revisionFactor));
  assert.deepEqual(fixed.rewards.find((r) => r.type === "correct"), { type: "correct", xp: 3, revision: true });
});

test("the original state is never mutated", () => {
  const start = defaultState();
  const frozen = JSON.stringify(start);
  play([answer("QUESTION_1", 5)], start);
  assert.equal(JSON.stringify(start), frozen);
});

test("completing a module pays once, even if answers are resubmitted", () => {
  const ids = mod().questionIds;
  const { state, rewards } = play(ids.map((q) => answer(q, null)));
  assert.equal(rewards.filter((r) => r.type === "module").length, 1);
  assert.equal(state.totals.modulesCompleted, 1);
  const again = play(ids.map((q) => answer(q, null)), state);
  assert.equal(again.rewards.filter((r) => r.type === "module").length, 0);
  assert.equal(again.state.totals.modulesCompleted, 1);
});

test("a perfect quiz needs every quiz question at the perfect score", () => {
  const almost = play([answer("QUESTION_AUTO_3", 5), answer("QUESTION_AUTO_4", 4)]);
  assert.equal(almost.state.totals.perfectQuizzes, 0);
  const perfect = play([answer("QUESTION_AUTO_4", 5)], almost.state);
  assert.equal(perfect.state.totals.perfectQuizzes, 1);
  assert.ok(perfect.rewards.some((r) => r.type === "perfect" && r.xp === X.perfectQuiz));
});

test("combo: consecutive correct answers earn a growing, capped bonus", () => {
  const m = mod("01", "chapter-01", {
    questionIds: Array.from({ length: 12 }, (_, i) => `QUESTION_${i + 1}`),
    quizIds: [],
  });
  const { state, rewards } = play(m.questionIds.map((q) => answer(q, 5, m)));
  const bonuses = rewards.filter((r) => r.type === "combo").map((r) => r.xp);
  assert.deepEqual(bonuses.slice(0, 5), [1, 2, 3, 4, 5]);
  assert.ok(bonuses.every((b) => b <= GAME.combo.maxBonus));
  assert.equal(state.combo, 12);
  assert.equal(state.totals.bestCombo, 12);
});

test("combo: a mistake keeps half the combo instead of resetting to zero", () => {
  const m = mod("01", "chapter-01", { questionIds: ["Q1", "Q2", "Q3", "Q4", "Q5"], quizIds: [] });
  const { state, rewards } = play([answer("Q1", 5, m), answer("Q2", 5, m), answer("Q3", 5, m), answer("Q4", 4, m), answer("Q5", 2, m)]);
  assert.equal(state.combo, 2);
  assert.deepEqual(rewards.at(-1)?.type === "mistake" ? rewards.at(-1) : rewards.find((r) => r.type === "mistake"), {
    type: "mistake",
    combo: 2,
  });
});

test("combo: answers without a score (AI off) don't change it", () => {
  const { state } = play([answer("QUESTION_1", 5), answer("QUESTION_2", null)]);
  assert.equal(state.combo, 1);
});

test("the daily goal pays once per day", () => {
  const n = GAME.daily.goalAnswers;
  const m = mod("01", "chapter-01", { questionIds: Array.from({ length: n + 2 }, (_, i) => `Q${i}`), quizIds: [] });
  const day1 = play(m.questionIds.map((q) => answer(q, null, m)));
  assert.equal(day1.rewards.filter((r) => r.type === "dailyGoal").length, 1);
  assert.equal(day1.state.totals.dailyGoals, 1);
  // The next day the goal can be earned again.
  const m2 = mod("02", "chapter-01", { questionIds: Array.from({ length: n }, (_, i) => `Q${i}`), quizIds: [] });
  let s = day1.state;
  const rewards = [];
  for (const q of m2.questionIds) {
    const r = applyEvent(s, answer(q, null, m2), at("2026-12-17"));
    s = r.state;
    rewards.push(...r.rewards);
  }
  assert.equal(rewards.filter((r) => r.type === "dailyGoal").length, 1);
  assert.equal(s.totals.dailyGoals, 2);
});

test("daily quests are deterministic, distinct and change with the date", () => {
  const a = questsFor("2026-12-16");
  assert.deepEqual(a, questsFor("2026-12-16"));
  assert.equal(a.length, GAME.daily.questsPerDay);
  assert.equal(new Set(a.map((q) => q.kind)).size, a.length);
  const week = Array.from({ length: 14 }, (_, i) => questsFor(`2026-12-${String(i + 1).padStart(2, "0")}`).map((q) => q.id).join());
  assert.ok(new Set(week).size > 1);
});

test("quests pay once per day", () => {
  const m = mod("01", "chapter-01", { questionIds: Array.from({ length: 8 }, (_, i) => `Q${i}`), quizIds: ["Q0", "Q1"] });
  const { state, rewards } = play(m.questionIds.map((q) => answer(q, 5, m)));
  const quests = rewards.filter((r) => r.type === "quest");
  assert.equal(new Set(quests.map((q) => q.type === "quest" && q.questId)).size, quests.length);
  const again = play([answer("Q0", 5, m)], state);
  assert.equal(again.rewards.filter((r) => r.type === "quest").length, 0);
});

test("XP total always equals the sum of the ledger", () => {
  const { state } = play(mod().questionIds.map((q) => answer(q, 5)));
  assert.equal(state.xp, Object.values(state.ledger).reduce((a, b) => a + b, 0));
});

test("leveling up is reported", () => {
  const m = mod("01", "chapter-01", { questionIds: Array.from({ length: 20 }, (_, i) => `Q${i}`), quizIds: [] });
  const { rewards } = play(m.questionIds.map((q) => answer(q, 5, m)));
  assert.ok(rewards.some((r) => r.type === "level" && r.level >= 2));
});

test("runs: recorded once, beat the ghost, capped practice XP", () => {
  const run = (id: string, ms: number, scores: number[]): Run => ({ id, at: at("2026-12-16").toISOString(), timed: true, ms, splits: [], scores });
  const first = play([{ type: "run", module: mod(), run: run("a", 400_000, [4, 3]) }]);
  assert.equal(first.state.totals.ghostWins, 0);
  assert.equal(first.state.xp, 1 * X.replayCorrect);
  const dup = applyEvent(first.state, { type: "run", module: mod(), run: run("a", 400_000, [4, 3]) }, at("2026-12-16"));
  assert.equal(dup.state, first.state, "a double submit changes nothing");
  const second = play([{ type: "run", module: mod(), run: run("b", 200_000, [5, 4]) }], first.state);
  assert.equal(second.state.totals.ghostWins, 1);
  assert.equal(second.state.totals.fastRuns, 1);
  assert.equal(second.state.runs["chapter-01/01"].bestTimed?.id, "b");
  let s = second.state;
  for (let i = 0; i < 30; i++) s = applyEvent(s, { type: "run", module: mod(), run: run(`c${i}`, 900_000, [5, 5]) }, at("2026-12-16")).state;
  assert.ok(s.days["2026-12-16"].replayXp <= X.replayDailyCap);
});

test("backfill credits old answers once, without combo or quests", () => {
  const answers = mod().questionIds.map((q, i) => ({
    key: `chapter-01/01/${q}`,
    score: 5,
    answeredAt: new Date(2026, 10, 2, 10, i).toISOString(),
  }));
  const s = backfill(defaultState(), answers, [mod()], ["2026-11-01", "2026-11-02"]);
  assert.equal(s.backfilled, true);
  assert.equal(s.combo, 0);
  assert.equal(s.totals.correct, 4);
  assert.equal(s.totals.modulesCompleted, 1);
  assert.equal(s.totals.perfectQuizzes, 1);
  assert.equal(s.totals.bestStreak, 2);
  assert.ok(!Object.keys(s.ledger).some((k) => k.startsWith("quest:") || k.startsWith("goal:")));
  assert.equal(backfill(s, answers, [mod()], []), s, "second backfill is a no-op");
});

test("unknown modules in old answers are skipped", () => {
  const s = backfill(defaultState(), [{ key: "chapter-99/01/QUESTION_1", score: 5, answeredAt: "2026-11-02T10:00:00Z" }], [mod()], []);
  assert.equal(s.xp, 0);
});

test("quest counters: quiz answers count once per question per day, improvements count when a score rises", () => {
  const { state } = play([
    answer("QUESTION_AUTO_3", 2),
    answer("QUESTION_AUTO_3", 3),
    answer("QUESTION_AUTO_3", 3),
    answer("QUESTION_1", 4),
  ]);
  const day = state.days["2026-12-16"];
  assert.equal(day.quiz, 1);
  assert.equal(day.qs.length, 2);
  assert.equal(day.improve, 1);
});

test("questProgress is capped at the target", async () => {
  const { questProgress } = await import("../lib/game/quests.ts");
  const { emptyDay } = await import("../lib/game/state.ts");
  const day = { ...emptyDay(), xp: 500 };
  assert.equal(questProgress({ id: "xp-40", kind: "xp", target: 40 }, day), 40);
});
