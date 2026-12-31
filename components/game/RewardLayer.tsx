"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Award, Flame, Sparkles, Star, Target, Zap } from "lucide-react";
import type { Reward } from "@/lib/game/engine";
import { onRewards, useGame } from "@/lib/game/client";
import { playSound, type SoundKind } from "@/lib/game/sound";
import { useI18n } from "../I18nProvider";
import { Button } from "../ui";
import { Mascot } from "./Mascot";
import { levelTitle, rewardText } from "./rewardText";

type Toast = { id: number; reward: Reward; text: string };

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function celebrate(big: boolean) {
  if (reducedMotion()) return;
  const styles = getComputedStyle(document.documentElement);
  const colors = ["--accent", "--xp", "--coral", "--violet"].map((v) => styles.getPropertyValue(v).trim());
  confetti({ particleCount: big ? 160 : 70, spread: big ? 90 : 60, origin: { y: 0.65 }, colors });
}

const icon: Partial<Record<Reward["type"], typeof Star>> = {
  correct: Star,
  combo: Zap,
  module: Sparkles,
  perfect: Sparkles,
  dailyGoal: Target,
  quest: Target,
  badge: Award,
  replay: Flame,
};

/**
 * Shows every reward the game hands out: toasts for XP, a dialog for level-ups, optional sounds,
 * and a polite live region so screen readers hear each update.
 */
export function RewardLayer() {
  const { m } = useI18n();
  const game = useGame();
  const soundOn = game?.settings.sound ?? false;
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const nextId = useRef(0);

  const push = useCallback(
    (rewards: Reward[]) => {
      // Inline feedback in the question card covers "correct", "combo" and "mistake"; the rest get a toast.
      const shown = rewards.filter((r) => r.type !== "mistake" && r.type !== "level");
      setToasts((list) => [...list, ...shown.map((reward) => ({ id: nextId.current++, reward, text: rewardText(m, reward) }))].slice(-4));
      setAnnouncement(rewards.map((r) => rewardText(m, r)).join(" "));

      const level = rewards.find((r) => r.type === "level");
      if (level?.type === "level") setLevelUp(level.level);
      if (level || rewards.some((r) => r.type === "perfect")) celebrate(true);
      else if (rewards.some((r) => r.type === "module" || r.type === "badge")) celebrate(false);

      if (soundRef.current) {
        const kind: SoundKind | null = level
          ? "level"
          : rewards.some((r) => r.type === "badge")
            ? "badge"
            : rewards.some((r) => r.type === "combo")
              ? "combo"
              : rewards.some((r) => r.type === "correct" || r.type === "quest" || r.type === "dailyGoal")
                ? "correct"
                : rewards.some((r) => r.type === "mistake")
                  ? "gentle"
                  : null;
        if (kind) playSound(kind);
      }
    },
    [m],
  );

  useEffect(() => onRewards(push), [push]);
  const closeLevelUp = useCallback(() => setLevelUp(null), []);

  useEffect(() => {
    if (!toasts.length) return;
    const timer = setTimeout(() => setToasts((list) => list.slice(1)), 4200);
    return () => clearTimeout(timer);
  }, [toasts]);

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div className="pointer-events-none fixed inset-x-0 top-16 z-[70] flex flex-col items-center gap-2 px-4" aria-hidden>
        {toasts.map(({ id, reward, text }) => {
          const Icon = icon[reward.type] ?? Star;
          return (
            <div
              key={id}
              className="animate-pop flex items-center gap-2.5 rounded-2xl border-2 border-xp/60 bg-surface px-4 py-2.5 text-sm font-semibold shadow-pop"
            >
              <span className="grid size-7 place-items-center rounded-full bg-xp text-fg">
                <Icon className="size-4" strokeWidth={2.5} />
              </span>
              {text}
            </div>
          );
        })}
      </div>

      {levelUp !== null && <LevelUpDialog level={levelUp} onClose={closeLevelUp} title={levelTitle(m, levelUp)} />}
    </>
  );
}

function LevelUpDialog({ level, title, onClose }: { level: number; title: string; onClose: () => void }) {
  const { m, t } = useI18n();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    button.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      // The dialog has one control: keep keyboard focus on it while it's open.
      if (e.key === "Tab") {
        e.preventDefault();
        button.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/45 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="level-up-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-pop flex w-full max-w-sm flex-col items-center gap-2 rounded-3xl border-2 border-xp bg-surface px-6 pt-6 pb-7 text-center shadow-2xl"
      >
        <Mascot mood="proud" size={112} />
        <p className="text-xs font-bold tracking-widest text-xp-ink uppercase">{t(m.game.level, { n: level })}</p>
        <h2 id="level-up-title" className="font-display text-3xl font-extrabold">
          {m.game.levelUpTitle}
        </h2>
        <p className="text-muted">
          {t(m.game.levelUpBody, { n: level })} <strong className="text-fg">{title}</strong>
        </p>
        <Button ref={button} size="lg" className="mt-3 w-full" onClick={onClose}>
          {m.game.levelUpCta}
        </Button>
      </div>
    </div>
  );
}
