import { test } from "node:test";
import assert from "node:assert/strict";
import { GAME } from "../lib/game/config.ts";
import { decodeChallenge, encodeChallenge, sanitizeNickname, type Challenge } from "../lib/game/challenge.ts";
import { standings, weekXp } from "../lib/game/league.ts";
import { defaultState, emptyDay } from "../lib/game/state.ts";

const base: Challenge = { quiz: "chapter-01/03", nickname: "Ana", correct: 2, total: 3, avg10: 42, seconds: 300 };
const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");

test("challenges round-trip", () => {
  assert.deepEqual(decodeChallenge(encodeChallenge(base), "chapter-01/03"), base);
  const untimed = { ...base, seconds: null, avg10: null };
  assert.deepEqual(decodeChallenge(encodeChallenge(untimed), "chapter-01/03"), untimed);
  const arabic = { ...base, nickname: "سارة" };
  assert.deepEqual(decodeChallenge(encodeChallenge(arabic), "chapter-01/03"), arabic);
});

test("challenges for another quiz, or malformed ones, are rejected", () => {
  assert.equal(decodeChallenge(encodeChallenge(base), "chapter-01/04"), null);
  for (const bad of [undefined, 5, "", "not base64!", "%%%", "x".repeat(GAME.challenge.maxEncodedLength + 1), enc([1, 2]), enc("hi")]) {
    assert.equal(decodeChallenge(bad, "chapter-01/03"), null, String(bad).slice(0, 20));
  }
});

test("challenges with impossible numbers are rejected", () => {
  const ok = { v: 1, q: "chapter-01/03", n: "Ana", c: 2, k: 3, a: 42, s: 300 };
  assert.ok(decodeChallenge(enc(ok), "chapter-01/03"));
  for (const patch of [{ c: 4 }, { c: -1 }, { k: 0 }, { k: 999 }, { a: 51 }, { a: 4.2 }, { s: 0 }, { s: "300" }, { v: 2 }, { q: "../etc" }, { n: "" }, { n: "<>!!" }]) {
    assert.equal(decodeChallenge(enc({ ...ok, ...patch }), "chapter-01/03"), null, JSON.stringify(patch));
  }
});

test("nicknames are sanitized and capped", () => {
  assert.equal(sanitizeNickname("  <script>alert(1)</script> "), "scriptalert1script");
  assert.equal(sanitizeNickname("Ana\u0000\u202e Lee"), "Ana Lee");
  assert.equal(sanitizeNickname("x".repeat(50)).length, GAME.challenge.nicknameMax);
  assert.equal(sanitizeNickname(42), "");
  // A decoded nickname is sanitized again, whatever the link says.
  const sneaky = enc({ v: 1, q: "chapter-01/03", n: "Bob<img src=x>", c: 1, k: 3, a: null, s: null });
  assert.equal(decodeChallenge(sneaky, "chapter-01/03")?.nickname, "Bobimg srcx");
});

test("weekly XP sums Monday to Sunday", () => {
  const s = defaultState();
  s.days["2026-12-13"] = { ...emptyDay(), xp: 99 }; // Sunday before
  s.days["2026-12-14"] = { ...emptyDay(), xp: 10 };
  s.days["2026-12-20"] = { ...emptyDay(), xp: 5 };
  assert.equal(weekXp(s, "2026-12-14"), 15);
  assert.equal(weekXp(s, "2026-12-07"), 99);
});

test("the league is deterministic, labels bots, and grows during the week", () => {
  const s = defaultState();
  s.days["2026-12-14"] = { ...emptyDay(), xp: 50 };
  const a = standings(s, "2026-12-14", 0.5, "You");
  assert.deepEqual(a, standings(s, "2026-12-14", 0.5, "You"));
  assert.equal(a.length, GAME.league.bots + 1);
  assert.equal(a.filter((r) => r.bot).length, GAME.league.bots);
  assert.equal(a.filter((r) => r.you).length, 1);
  assert.ok(a.every((r, i) => i === 0 || a[i - 1].xp >= r.xp));
  const start = standings(s, "2026-12-14", 0, "You");
  assert.ok(start.filter((r) => r.bot).every((r) => r.xp === 0));
  assert.equal(start[0].you, true, "ties go to the learner");
  const end = standings(s, "2026-12-14", 1, "You");
  assert.ok(end.filter((r) => r.bot).some((r) => r.xp > 0));
});
