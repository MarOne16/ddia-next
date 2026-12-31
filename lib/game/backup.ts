/** Export and import of everything saved in this browser, as one JSON file. Pure functions. */
import { readProgress, type ProgressState } from "../storage/progress-data.ts";
import { GAME } from "./config.ts";
import { migrate, type GameState } from "./state.ts";

export const BACKUP_APP = "ddia-interactive";
const MAX_BYTES = 5_000_000;

export type Backup = {
  app: typeof BACKUP_APP;
  format: 1;
  exportedAt: string;
  gamification: GameState;
  progress: ProgressState;
};

export function makeBackup(game: GameState, progress: ProgressState, now: Date): Backup {
  return { app: BACKUP_APP, format: 1, exportedAt: now.toISOString(), gamification: game, progress };
}

export type ImportResult =
  | { ok: true; game: GameState; progress: ProgressState }
  | { ok: false; error: "tooLarge" | "json" | "format" };

/** Validate an uploaded backup. Both halves go through the same readers as data loaded from storage. */
export function parseBackup(text: string): ImportResult {
  if (text.length > MAX_BYTES) return { ok: false, error: "tooLarge" };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "json" };
  }
  if (typeof raw !== "object" || raw === null) return { ok: false, error: "format" };
  const b = raw as Partial<Record<keyof Backup, unknown>>;
  if (b.app !== BACKUP_APP || b.format !== 1 || typeof b.gamification !== "object" || b.gamification === null) {
    return { ok: false, error: "format" };
  }
  const version = (b.gamification as { version?: unknown }).version;
  if (typeof version !== "number" || version > GAME.version) return { ok: false, error: "format" };
  return { ok: true, game: migrate(b.gamification), progress: readProgress(b.progress) };
}
