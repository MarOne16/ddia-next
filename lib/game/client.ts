"use client";

/**
 * The browser side of the game: one store, a React hook, and a reward event bus.
 * Components read with `useGame()` and change state with `dispatch()`; they never touch storage.
 */
import { useSyncExternalStore } from "react";
import { createLocalStore } from "../storage/local";
import { GAME } from "./config";
import { applyEvent, backfill, type GameEvent, type ModuleInfo, type Options, type Reward } from "./engine";
import { defaultState, migrate, type GameState, type Settings } from "./state";

export const gameStore = createLocalStore<GameState>({ key: GAME.storageKey, defaults: defaultState, read: migrate });

let snapshot: GameState | null = null;
const listeners = new Set<() => void>();
const rewardListeners = new Set<(rewards: Reward[]) => void>();

function current(): GameState {
  snapshot ??= gameStore.load();
  return snapshot;
}

function commit(next: GameState) {
  snapshot = next;
  gameStore.save(next);
  listeners.forEach((l) => l());
}

/** The freshest state: storage first (another tab may have changed it), unless storage is full and stale. */
function fresh(): GameState {
  return gameStore.status() === "full" ? current() : gameStore.load();
}

export function dispatch(event: GameEvent, opts?: Options): Reward[] {
  const before = fresh();
  const { state, rewards } = applyEvent(before, event, new Date(), opts);
  if (state !== before) commit(state);
  if (rewards.length) rewardListeners.forEach((l) => l(rewards));
  return rewards;
}

export function runBackfill(
  answers: { key: string; score: number | null; answeredAt: string }[],
  modules: ModuleInfo[],
  days: string[],
) {
  const before = fresh();
  if (before.backfilled) return;
  commit(backfill(before, answers, modules, days));
}

export function updateSettings(patch: Partial<Settings>) {
  const before = fresh();
  commit(migrate({ ...before, settings: { ...before.settings, ...patch } }));
}

export function replaceGame(next: GameState) {
  commit(migrate(next));
}

export function resetGame() {
  gameStore.reset();
  // Keep `backfilled` so wiped progress isn't re-credited from answers that are also being reset.
  commit({ ...defaultState(), backfilled: true });
}

export function onRewards(listener: (rewards: Reward[]) => void) {
  rewardListeners.add(listener);
  return () => void rewardListeners.delete(listener);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const off = gameStore.onExternalChange(() => {
    snapshot = gameStore.load();
    listener();
  });
  return () => {
    listeners.delete(listener);
    off();
  };
}

/** null during server render and hydration (show a skeleton), then the saved game state. */
export function useGame(): GameState | null {
  return useSyncExternalStore(subscribe, current, () => null);
}

export const storageStatus = () => gameStore.status();
