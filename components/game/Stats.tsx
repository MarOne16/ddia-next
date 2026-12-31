"use client";

import Link from "next/link";
import { Flame, Snowflake, Target, Zap } from "lucide-react";
import { GAME } from "@/lib/game/config";
import { localDay } from "@/lib/game/dates";
import { levelInfo } from "@/lib/game/levels";
import type { GameState } from "@/lib/game/state";
import { streakInfo } from "@/lib/game/streak";
import { useI18n } from "../I18nProvider";
import { ProgressBar, Skeleton, cx } from "../ui";
import { levelTitle } from "./rewardText";

const card = "flex flex-col gap-2 rounded-3xl border-2 border-line bg-surface p-4";

export function LevelCard({ game }: { game: GameState }) {
  const { m, t } = useI18n();
  const info = levelInfo(game.xp);
  return (
    <div className={card}>
      <div className="flex items-center gap-3">
        <span className="grid size-11 flex-none place-items-center rounded-2xl bg-xp font-display text-lg font-extrabold text-fg">
          {info.level}
        </span>
        <span className="min-w-0">
          <span className="block text-xs font-semibold tracking-wide text-subtle uppercase">{t(m.game.level, { n: info.level })}</span>
          <strong className="block truncate font-display text-lg font-bold">{levelTitle(m, info.level)}</strong>
        </span>
      </div>
      <ProgressBar pct={info.pct} tone="xp" label={t(m.game.xpToNext, { n: info.span - info.into, level: info.level + 1 })} />
      <p className="flex justify-between text-[13px] text-muted">
        <span className="font-semibold text-fg tabular-nums">{t(m.game.xp, { n: game.xp })}</span>
        <span>{t(m.game.xpToNext, { n: info.span - info.into, level: info.level + 1 })}</span>
      </p>
    </div>
  );
}

export function StreakCard({ game }: { game: GameState }) {
  const { m, plural } = useI18n();
  const s = streakInfo(game.activeDays, localDay());
  return (
    <div className={card}>
      <div className="flex items-center gap-3">
        <span
          className={cx(
            "grid size-11 flex-none place-items-center rounded-2xl",
            s.current > 0 ? "bg-coral text-white" : "bg-surface-3 text-subtle",
          )}
        >
          <Flame className={cx("size-6", s.activeToday && "animate-wiggle")} aria-hidden />
        </span>
        <span>
          <strong className="block font-display text-lg font-bold">{plural(m.game.streakDays, s.current)}</strong>
          <span className="block text-[13px] text-muted">
            {s.current === 0 ? m.game.streakStart : s.activeToday ? m.game.streakSafe : m.game.streakAtRisk}
          </span>
        </span>
      </div>
      <p className="mt-auto flex items-center gap-1.5 text-[13px] text-muted" title={m.game.freezeHelp}>
        <Snowflake className="size-4 text-accent" aria-hidden />
        {s.freezesLeft > 0 ? m.game.freezeReady : m.game.freezeUsed}
        <span className="sr-only">. {m.game.freezeHelp}</span>
      </p>
    </div>
  );
}

export function DailyGoalCard({ game }: { game: GameState }) {
  const { m, t } = useI18n();
  const done = Math.min(game.days[localDay()]?.qs.length ?? 0, GAME.daily.goalAnswers);
  const goal = GAME.daily.goalAnswers;
  const pct = Math.round((done / goal) * 100);
  const reached = done >= goal;
  return (
    <div className={card}>
      <div className="flex items-center gap-3">
        <span
          className="relative grid size-11 flex-none place-items-center rounded-full"
          style={{ background: `conic-gradient(var(--success) ${pct}%, var(--surface-3) 0)` }}
          aria-hidden
        >
          <span className="absolute inset-[5px] rounded-full bg-surface" />
          <Target className={cx("relative size-5", reached ? "text-success" : "text-subtle")} />
        </span>
        <span>
          <span className="block text-xs font-semibold tracking-wide text-subtle uppercase">{m.game.dailyGoal}</span>
          <strong className="block font-display text-lg font-bold">
            {reached ? m.game.dailyGoalDone : t(m.game.dailyGoalProgress, { done, goal })}
          </strong>
        </span>
      </div>
      <ProgressBar pct={pct} tone="success" label={t(m.game.dailyGoalProgress, { done, goal })} className="mt-auto" />
    </div>
  );
}

export function StatCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-[112px] rounded-3xl" />
      ))}
    </>
  );
}

/** Compact streak and level chips for the top bar (visible on mobile too). */
export function HeaderStats({ game }: { game: GameState | null }) {
  const { m, t, plural, href } = useI18n();
  if (!game) return <Skeleton className="h-8 w-28 rounded-full" />;
  const s = streakInfo(game.activeDays, localDay());
  const info = levelInfo(game.xp);
  return (
    <Link
      href={href("/")}
      className="flex h-9 items-center gap-1 rounded-full border-2 border-line bg-surface px-1 text-[13px] font-bold tabular-nums hover:border-line-strong"
      aria-label={`${plural(m.game.streakDays, s.current)}, ${t(m.game.level, { n: info.level })}, ${t(m.game.xp, { n: game.xp })}`}
    >
      <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-fg">
        <Flame className={cx("size-4", s.current > 0 ? "text-coral" : "text-subtle")} aria-hidden /> {s.current}
      </span>
      <span className="flex items-center gap-1 rounded-full bg-xp-soft px-2 py-0.5 text-xp-ink">
        <Zap className="size-4" aria-hidden /> {info.level}
      </span>
    </Link>
  );
}
