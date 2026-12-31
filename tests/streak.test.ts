import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, daysBetween, localDay, weekStart } from "../lib/game/dates.ts";
import { longestRun, streakInfo } from "../lib/game/streak.ts";

// 2026-12-14 is a Monday.
const run = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));

test("no activity means no streak", () => {
  assert.equal(streakInfo([], "2026-12-16").current, 0);
});

test("consecutive days count, today included", () => {
  const s = streakInfo(run("2026-12-14", 3), "2026-12-16");
  assert.equal(s.current, 3);
  assert.equal(s.activeToday, true);
  assert.equal(s.atRisk, false);
});

test("the streak survives until the end of the day after the last activity", () => {
  const s = streakInfo(run("2026-12-14", 3), "2026-12-17");
  assert.equal(s.current, 3);
  assert.equal(s.activeToday, false);
});

test("a freeze covers one missed day", () => {
  // Mon, Tue active, Wed missed, Thu active.
  const s = streakInfo(["2026-12-14", "2026-12-15", "2026-12-17"], "2026-12-17");
  assert.equal(s.current, 4);
  assert.deepEqual(s.frozen, ["2026-12-16"]);
  assert.equal(s.freezesLeft, 0);
});

test("a freeze keeps the streak alive when yesterday was missed, and flags it at risk", () => {
  const s = streakInfo(["2026-12-14", "2026-12-15"], "2026-12-17");
  assert.equal(s.current, 3);
  assert.equal(s.atRisk, true);
});

test("two missed days in a row end the streak", () => {
  assert.equal(streakInfo(["2026-12-14", "2026-12-15"], "2026-12-18").current, 0);
  const s = streakInfo(["2026-12-10", "2026-12-11", "2026-12-14", "2026-12-15"], "2026-12-15");
  assert.equal(s.current, 2);
});

test("only one freeze per week", () => {
  // Same week (Mon 14 – Sun 20): gaps on Tue 15 and Thu 17.
  const s = streakInfo(["2026-12-14", "2026-12-16", "2026-12-18"], "2026-12-18");
  assert.equal(s.current, 3); // Thu 17 frozen, Wed 16, Fri 18; Tue 15 can't be frozen too
  assert.deepEqual(s.frozen, ["2026-12-17"]);
});

test("freezes in different weeks both count", () => {
  // Gap on Sun 13 (week of Dec 7) and on Wed 16 (week of Dec 14).
  const s = streakInfo(["2026-12-11", "2026-12-12", "2026-12-14", "2026-12-15", "2026-12-17"], "2026-12-17");
  assert.equal(s.current, 7);
  assert.equal(s.frozen.length, 2);
});

test("the streak follows date changes: next day, then two days later", () => {
  const days = run("2026-12-14", 5);
  assert.equal(streakInfo(days, "2026-12-18").current, 5);
  assert.equal(streakInfo(days, "2026-12-19").current, 5); // not over yet
  assert.equal(streakInfo(days, "2026-12-20").current, 6); // Sat missed, frozen, at risk
  assert.equal(streakInfo(days, "2026-12-21").current, 0); // Sat and Sun missed
});

test("day arithmetic crosses daylight-saving changes and month ends", () => {
  assert.equal(addDays("2026-03-28", 2), "2026-03-30"); // EU DST starts Mar 29
  assert.equal(addDays("2026-10-31", 1), "2026-11-01");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(daysBetween("2026-03-01", "2026-04-01"), 31);
  assert.equal(weekStart("2026-12-20"), "2026-12-14"); // Sunday → Monday
  assert.equal(weekStart("2026-12-14"), "2026-12-14");
});

test("localDay uses the local calendar, not UTC", () => {
  assert.equal(localDay(new Date(2026, 11, 31, 23, 59)), "2026-12-31");
  assert.equal(localDay(new Date(2027, 0, 1, 0, 1)), "2027-01-01");
});

test("longestRun finds the longest consecutive stretch", () => {
  assert.equal(longestRun([]), 0);
  assert.equal(longestRun(["2026-12-01", "2026-12-02", "2026-12-04", "2026-12-05", "2026-12-06"]), 3);
});
