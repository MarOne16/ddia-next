import { test } from "node:test";
import assert from "node:assert/strict";
import { createLocalStore, memoryBackend, type Backend } from "../lib/storage/local.ts";
import { readProgress } from "../lib/storage/progress-data.ts";
import { parseBackup, makeBackup } from "../lib/game/backup.ts";
import { GAME } from "../lib/game/config.ts";
import { defaultState, migrate, sanitize } from "../lib/game/state.ts";

const store = (backend: Backend = memoryBackend()) =>
  createLocalStore({ key: GAME.storageKey, defaults: defaultState, read: migrate, backend });

test("missing data loads the defaults", () => {
  assert.deepEqual(store().load(), defaultState());
});

test("save, load and reset round-trip", () => {
  const s = store();
  const state = { ...defaultState(), xp: 42 };
  s.save(state);
  assert.equal(s.load().xp, 42);
  s.reset();
  assert.equal(s.load().xp, 0);
});

test("corrupted JSON falls back to defaults and keeps a copy", () => {
  const backend = memoryBackend();
  backend.setItem(GAME.storageKey, "{not json");
  assert.deepEqual(store(backend).load(), defaultState());
  assert.equal(backend.getItem(`${GAME.storageKey}:corrupt`), "{not json");
});

test("wrong types are repaired field by field", () => {
  const s = sanitize({
    xp: "lots",
    combo: -3,
    questions: { "a/b/Q": { best: 9 }, "a/b/R": { best: 4 }, bad: "x" },
    ledger: { ok: 5, nope: "5", neg: -1 },
    activeDays: ["2026-12-01", "yesterday", 5, "2026-02-30", "2026-12-01"],
    days: { "2026-12-01": { xp: 10, qs: ["a", 3] }, nope: { xp: 1 } },
    badges: { "streak-3": "2026-12-01T00:00:00Z", x: "not a date" },
    settings: { sound: "yes", nickname: "x".repeat(99) },
    totals: { correct: 3.7, ghostWins: "a" },
    runs: { "a/b": { best: { id: "r", at: "nope", scores: [] }, recent: "x" } },
  });
  assert.equal(s.xp, 0);
  assert.equal(s.combo, 0);
  assert.deepEqual(s.questions, { "a/b/Q": { best: null }, "a/b/R": { best: 4 } });
  assert.deepEqual(s.ledger, { ok: 5 });
  assert.deepEqual(s.activeDays, ["2026-12-01"]);
  assert.deepEqual(Object.keys(s.days), ["2026-12-01"]);
  assert.deepEqual(s.days["2026-12-01"].qs, ["a"]);
  assert.deepEqual(Object.keys(s.badges), ["streak-3"]);
  assert.equal(s.settings.sound, false);
  assert.equal(s.settings.nickname.length, GAME.challenge.nicknameMax);
  assert.equal(s.totals.correct, 3);
  assert.equal(s.totals.ghostWins, 0);
  assert.equal(s.runs["a/b"].best, null);
  assert.deepEqual(s.runs["a/b"].recent, []);
});

test("non-object data loads the defaults", () => {
  for (const raw of [null, 3, "x", [1, 2], true]) assert.deepEqual(migrate(raw), defaultState());
});

test("a backend that throws never crashes", () => {
  const broken: Backend = {
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: () => {
      throw new Error("SecurityError");
    },
    removeItem: () => {
      throw new Error("SecurityError");
    },
  };
  const s = store(broken);
  assert.deepEqual(s.load(), defaultState());
  assert.doesNotThrow(() => s.save(defaultState()));
  assert.doesNotThrow(() => s.reset());
});

test("a full storage reports it and recovers", () => {
  let full = true;
  const inner = memoryBackend();
  const backend: Backend = {
    ...inner,
    setItem: (k, v) => {
      if (full) throw new DOMException("quota", "QuotaExceededError");
      inner.setItem(k, v);
    },
  };
  const s = store(backend);
  s.save(defaultState());
  assert.equal(s.status(), "full");
  full = false;
  s.save(defaultState());
  assert.equal(s.status(), "ok");
});

test("saved answers are validated", () => {
  const p = readProgress({
    version: 1,
    answers: {
      "c/m/Q1": { answer: "x", answeredAt: "2026-12-01T00:00:00Z", score: 4, feedback: 3 },
      "c/m/Q2": { answer: 5 },
      "c/m/Q3": "nope",
    },
    days: ["2026-12-01", "x"],
  });
  assert.deepEqual(Object.keys(p.answers), ["c/m/Q1"]);
  assert.equal(p.answers["c/m/Q1"].feedback, "");
  assert.deepEqual(p.days, ["2026-12-01"]);
  assert.deepEqual(readProgress({ version: 2 }).answers, {});
});

test("backups round-trip and reject foreign files", () => {
  const game = { ...defaultState(), xp: 99 };
  const text = JSON.stringify(makeBackup(game, { version: 1, answers: {}, days: [] }, new Date()));
  const ok = parseBackup(text);
  assert.ok(ok.ok && ok.game.xp === 99);
  assert.deepEqual(parseBackup("{"), { ok: false, error: "json" });
  assert.deepEqual(parseBackup(JSON.stringify({ app: "other" })), { ok: false, error: "format" });
  assert.deepEqual(parseBackup(JSON.stringify({ app: "ddia-interactive", format: 1, gamification: { version: 99 } })), {
    ok: false,
    error: "format",
  });
});
