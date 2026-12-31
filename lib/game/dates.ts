/**
 * Calendar days as "YYYY-MM-DD" strings in the learner's local time zone.
 * Day arithmetic happens in UTC on those strings, so daylight-saving changes never skip or repeat a day.
 */
export type DayKey = string;

const DAY_MS = 86_400_000;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const toUtc = (day: DayKey) => Date.parse(`${day}T00:00:00Z`);
function fromUtc(ms: number): DayKey {
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

/** A real calendar day in "YYYY-MM-DD" form ("2026-02-30" is rejected). */
export const isDayKey = (value: unknown): value is DayKey =>
  typeof value === "string" && DAY_PATTERN.test(value) && fromUtc(toUtc(value)) === value;

/** The learner's local calendar day for a moment in time. */
export function localDay(date: Date = new Date()): DayKey {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}


export const addDays = (day: DayKey, n: number): DayKey => fromUtc(toUtc(day) + n * DAY_MS);

/** Whole days from `a` to `b` (positive when b is later). */
export const daysBetween = (a: DayKey, b: DayKey) => Math.round((toUtc(b) - toUtc(a)) / DAY_MS);

/** Monday of the week that contains `day`. Weeks run Monday to Sunday. */
export function weekStart(day: DayKey): DayKey {
  const weekday = new Date(toUtc(day)).getUTCDay(); // 0 = Sunday
  return addDays(day, -((weekday + 6) % 7));
}

/** The seven days of the week that starts on `monday`. */
export const weekDays = (monday: DayKey): DayKey[] => Array.from({ length: 7 }, (_, i) => addDays(monday, i));

/** Share of the week that has passed at `now`, from 0 (Monday 00:00) to 1 (Sunday 24:00). */
export function weekElapsed(now: Date): number {
  const monday = weekStart(localDay(now));
  const dayIndex = daysBetween(monday, localDay(now));
  const minutes = now.getHours() * 60 + now.getMinutes();
  return Math.min(1, (dayIndex + minutes / 1440) / 7);
}
