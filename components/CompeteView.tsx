"use client";

import Link from "next/link";
import { Bot, Flag, Ghost, Trophy, TrendingUp } from "lucide-react";
import { useGame } from "@/lib/game/client";
import { addDays, localDay, weekElapsed, weekStart } from "@/lib/game/dates";
import { moduleKey, questionKey } from "@/lib/game/engine";
import { dailyXp, standings, weekXp } from "@/lib/game/league";
import { summarizeRun } from "@/lib/game/runs";
import type { GameState } from "@/lib/game/state";
import { toModuleInfo } from "@/lib/path";
import type { ChapterNav } from "@/lib/types";
import { Mascot } from "./game/Mascot";
import { formatTime } from "./RaceView";
import { useI18n } from "./I18nProvider";
import { Shell } from "./Shell";
import { Skeleton, StateCard, Tag, cx } from "./ui";

export function CompeteView({ nav, aiConfigured }: { nav: ChapterNav[]; aiConfigured: boolean }) {
  const { m, href } = useI18n();
  const c = m.compete;
  const game = useGame();

  return (
    <Shell nav={nav} aiConfigured={aiConfigured} crumbs={[{ label: m.common.home, href: href("/") }, { label: c.title }]} wide>
      <header className="mb-8 flex items-center gap-4">
        <Mascot mood="proud" size={80} />
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">{c.title}</h1>
          <p className="text-muted">{c.intro}</p>
        </div>
      </header>
      {game ? (
        <div className="flex flex-col gap-8">
          <WeekVsWeek game={game} />
          <League game={game} />
          <Bests game={game} nav={nav} />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <Skeleton className="h-56 rounded-3xl" />
          <Skeleton className="h-96 rounded-3xl" />
        </div>
      )}
    </Shell>
  );
}

function WeekVsWeek({ game }: { game: GameState }) {
  const { m, t } = useI18n();
  const c = m.compete;
  const monday = weekStart(localDay());
  const lastMonday = addDays(monday, -7);
  const now = weekXp(game, monday);
  const before = weekXp(game, lastMonday);
  const thisDays = dailyXp(game, monday);
  const lastDays = dailyXp(game, lastMonday);
  const max = Math.max(10, ...thisDays, ...lastDays);
  const diff = now - before;

  return (
    <section aria-labelledby="week" className="min-w-0 rounded-3xl border-2 border-line bg-surface p-5">
      <h2 id="week" className="mb-4 flex items-center gap-2 font-display text-xl font-bold">
        <TrendingUp className="size-5 text-accent" aria-hidden /> {c.weekTitle}
      </h2>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-accent-soft px-4 py-3">
          <p className="text-xs font-semibold text-accent-ink">{c.thisWeek}</p>
          <p className="font-display text-2xl font-extrabold tabular-nums">{t(m.game.xp, { n: now })}</p>
        </div>
        <div className="rounded-2xl bg-surface-2 px-4 py-3">
          <p className="text-xs font-semibold text-subtle">{c.lastWeek}</p>
          <p className="font-display text-2xl font-extrabold text-muted tabular-nums">{t(m.game.xp, { n: before })}</p>
        </div>
      </div>
      <p className="mb-4 text-sm font-semibold">
        {diff > 0 ? t(c.ahead, { n: diff }) : diff < 0 ? t(c.behind, { n: -diff }) : c.even}
      </p>
      <div className="flex h-32 items-end gap-2" aria-hidden>
        {c.weekdays.map((day, i) => (
          <div key={day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <div className="flex h-full w-full items-end justify-center gap-0.5">
              <span className="w-1/2 max-w-4 rounded-t-md bg-accent" style={{ height: `${(thisDays[i] / max) * 100}%`, minHeight: 2 }} />
              <span className="w-1/2 max-w-4 rounded-t-md bg-line-strong" style={{ height: `${(lastDays[i] / max) * 100}%`, minHeight: 2 }} />
            </div>
            <span className="max-w-full truncate text-[11px] font-semibold text-subtle">{c.weekdaysShort[i]}</span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>{c.chartLabel}</caption>
        <thead>
          <tr>
            <td />
            <th scope="col">{c.thisWeek}</th>
            <th scope="col">{c.lastWeek}</th>
          </tr>
        </thead>
        <tbody>
          {c.weekdays.map((day, i) => (
            <tr key={day}>
              <th scope="row">{day}</th>
              <td>{thisDays[i]}</td>
              <td>{lastDays[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 flex gap-4 text-xs text-muted" aria-hidden>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-accent" /> {c.thisWeek}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-line-strong" /> {c.lastWeek}
        </span>
      </p>
    </section>
  );
}

function League({ game }: { game: GameState }) {
  const { m, t } = useI18n();
  const c = m.compete;
  const rows = standings(game, weekStart(localDay()), weekElapsed(new Date()), game.settings.nickname || c.you);
  const rank = rows.findIndex((r) => r.you) + 1;

  return (
    <section aria-labelledby="league" className="min-w-0 rounded-3xl border-2 border-line bg-surface p-5">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="league" className="flex items-center gap-2 font-display text-xl font-bold">
          <Trophy className="size-5 text-xp-ink" aria-hidden /> {c.leagueTitle}
        </h2>
        <span className="text-sm font-semibold">{t(c.yourRank, { n: rank, total: rows.length })}</span>
      </div>
      <p className="mb-4 flex items-start gap-2 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-[13px] text-muted">
        <Bot className="mt-0.5 size-4 flex-none" aria-hidden /> {c.leagueNote}
      </p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-start text-xs text-subtle">
            <th scope="col" className="w-12 pb-2 text-start font-semibold">{c.rank}</th>
            <th scope="col" className="pb-2 text-start font-semibold">{c.name}</th>
            <th scope="col" className="pb-2 text-end font-semibold">{c.xp}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={row.id}
              className={cx("border-t border-line", row.you && "bg-accent-soft font-bold")}
              aria-current={row.you ? "true" : undefined}
            >
              <td className="py-2.5 ps-2 tabular-nums">{i + 1}</td>
              <td className="py-2.5">
                <span className="flex items-center gap-2">
                  {row.bot ? <Bot className="size-4 text-subtle" aria-hidden /> : <Mascot size={20} />}
                  <span className="truncate" dir="auto">{row.name}</span>
                  {row.bot ? <Tag>{c.bot}</Tag> : <Tag tone="accent">{c.you}</Tag>}
                </span>
              </td>
              <td className="py-2.5 pe-2 text-end tabular-nums">{row.xp}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Bests({ game, nav }: { game: GameState; nav: ChapterNav[] }) {
  const { m, t, href } = useI18n();
  const c = m.compete;
  const rows = nav
    .flatMap((ch) => ch.modules.map((mod) => ({ ch, mod })))
    .filter(({ mod }) => mod.quizIds.length > 0)
    .map(({ ch, mod }) => {
      const info = toModuleInfo(mod);
      const scores = mod.quizIds.map((q) => game.questions[questionKey(info, q)]);
      const answered = scores.every(Boolean);
      const numeric = scores.map((s) => s?.best).filter((s): s is number => typeof s === "number");
      const runs = game.runs[moduleKey(info)];
      return {
        ch,
        mod,
        quizAvg: answered && numeric.length ? Math.round((numeric.reduce((a, b) => a + b, 0) / numeric.length) * 10) / 10 : null,
        answered,
        best: runs?.best ? summarizeRun(runs.best) : null,
        bestTime: runs?.bestTimed ? runs.bestTimed.ms : null,
      };
    })
    .filter((r) => r.answered || r.best);

  return (
    <section aria-labelledby="bests" className="min-w-0 rounded-3xl border-2 border-line bg-surface p-5">
      <h2 id="bests" className="mb-4 flex items-center gap-2 font-display text-xl font-bold">
        <Flag className="size-5 text-coral" aria-hidden /> {c.bestsTitle}
      </h2>
      {rows.length === 0 ? (
        <StateCard mascot={<Mascot mood="think" size={72} />} title={c.bestsTitle}>
          {c.bestsEmpty}
        </StateCard>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-xs text-subtle">
                <th scope="col" className="pb-2 text-start font-semibold">{c.quiz}</th>
                <th scope="col" className="pb-2 text-end font-semibold">{c.firstTry}</th>
                <th scope="col" className="pb-2 text-end font-semibold">{c.bestRun}</th>
                <th scope="col" className="pb-2 text-end font-semibold">{c.bestTime}</th>
                <th scope="col" className="pb-2"><span className="sr-only">{c.race}</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ ch, mod, quizAvg, best, bestTime }) => (
                <tr key={`${ch.id}/${mod.id}`} className="border-t border-line">
                  <td className="py-2.5 pe-3">
                    <span className="block text-xs text-subtle">
                      {t(m.common.chapterN, { n: ch.number })} · {t(m.common.moduleN, { n: mod.position })}
                    </span>
                    <span className="font-semibold">{mod.title}</span>
                  </td>
                  <td className="py-2.5 text-end tabular-nums">{quizAvg !== null ? `${quizAvg}/5` : c.none}</td>
                  <td className="py-2.5 text-end tabular-nums">
                    {best ? `${best.correct}/${mod.quizIds.length}${best.avg !== null ? ` · ${best.avg}/5` : ""}` : c.none}
                  </td>
                  <td className="py-2.5 text-end tabular-nums">{bestTime !== null ? formatTime(bestTime) : c.none}</td>
                  <td className="py-2.5 ps-3 text-end">
                    <Link
                      href={href(`/chapter/${ch.id}/module/${mod.id}/race`)}
                      className="inline-flex items-center gap-1.5 rounded-xl border-2 border-line px-3 py-1.5 text-[13px] font-semibold hover:border-accent"
                    >
                      <Ghost className="size-3.5" aria-hidden /> {c.race}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
