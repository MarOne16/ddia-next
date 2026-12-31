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
