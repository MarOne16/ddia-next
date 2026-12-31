/** Friend challenges travel in the URL, so everything here treats input as untrusted. Pure functions. */
import { GAME } from "./config.ts";

/**
 * Keep a nickname safe to show and share: Unicode letters, digits, spaces, "-", "_" and ".",
 * no control or invisible characters, collapsed spaces, at most `nicknameMax` characters.
 */
export function sanitizeNickname(input: unknown): string {
  if (typeof input !== "string") return "";
  return [...input.normalize("NFKC").replace(/[^\p{L}\p{M}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trimStart()]
    .slice(0, GAME.challenge.nicknameMax)
    .join("")
    .trim();
}

/** What a challenge link carries: the quiz, a nickname and a result. Nothing else. */
export type Challenge = {
  /** "chapter-01/03" */
  quiz: string;
  nickname: string;
  correct: number;
  total: number;
  /** Average score × 10 (e.g. 42 = 4.2), or null without AI scores. */
  avg10: number | null;
  /** Writing time in seconds, or null for an untimed run. */
  seconds: number | null;
};

const QUIZ_PATTERN = /^chapter-\d{2}\/\d{2}$/;

function toBase64Url(text: string) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string) {
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeChallenge(c: Challenge): string {
  return toBase64Url(
    JSON.stringify({ v: 1, q: c.quiz, n: sanitizeNickname(c.nickname), c: c.correct, k: c.total, a: c.avg10, s: c.seconds }),
  );
}

const int = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : undefined;

/**
 * Decode a challenge from a URL. Returns null for anything malformed, oversized, for another quiz
 * than `expectedQuiz`, or with impossible numbers. The nickname is re-sanitized.
 */
export function decodeChallenge(encoded: unknown, expectedQuiz: string, maxQuestions = 50): Challenge | null {
  if (typeof encoded !== "string" || !encoded || encoded.length > GAME.challenge.maxEncodedLength) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(fromBase64Url(encoded));
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (o.v !== 1 || typeof o.q !== "string" || !QUIZ_PATTERN.test(o.q) || o.q !== expectedQuiz) return null;
  const total = int(o.k, 1, maxQuestions);
  const correct = total === undefined ? undefined : int(o.c, 0, total);
  const avg10 = o.a === null ? null : int(o.a, 10, 50);
  const seconds = o.s === null ? null : int(o.s, 1, 24 * 3600);
  const nickname = sanitizeNickname(o.n);
  if (total === undefined || correct === undefined || avg10 === undefined || seconds === undefined || !nickname) return null;
  return { quiz: o.q, nickname, correct, total, avg10, seconds };
}
