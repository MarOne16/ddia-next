"use client";

import { MessageSquareText, PenLine, Sparkles } from "lucide-react";
import { useGame } from "@/lib/game/client";
import { nextModule } from "@/lib/path";
import { useProgress } from "@/lib/progress";
import type { ChapterNav } from "@/lib/types";
import { DailyGoalCard, LevelCard, StatCardsSkeleton, StreakCard } from "./game/Stats";
import { LearningPath } from "./game/LearningPath";
import { QuestsCard } from "./game/Quests";
import { Mascot } from "./game/Mascot";
import { useI18n } from "./I18nProvider";
import { Shell } from "./Shell";
import { ButtonLink, ForwardArrow, Skeleton } from "./ui";

const stepIcons = [MessageSquareText, PenLine, Sparkles];

export function HomeView({ nav, aiConfigured }: { nav: ChapterNav[]; aiConfigured: boolean }) {
  const { m, t, href } = useI18n();
  const progress = useProgress();
  const game = useGame();
  const ready = progress !== null && game !== null;
  const next = ready ? nextModule(progress, nav) : null;
  const started = ready && Object.keys(progress.answers).length > 0;
  const nextChapter = next ? nav.find((c) => c.id === next.chapterId) : null;

  const howItWorks = (
    <section className="mb-12" aria-labelledby="how-it-works">
      <h2 id="how-it-works" className="mb-4 font-display text-xl font-bold">
        {m.home.howItWorks}
      </h2>
      <ol className="grid gap-3 md:grid-cols-3">
        {m.home.steps.map(({ title, text }, i) => {
          const Icon = stepIcons[i];
          return (
            <li key={title} className="flex gap-3 rounded-3xl border-2 border-line bg-surface p-4">
              <span className="grid size-9 flex-none place-items-center rounded-xl bg-violet-soft text-violet">
                <Icon className="size-4" aria-hidden />
              </span>
              <div>
                <h3 className="mb-1 text-[14.5px] font-semibold">{title}</h3>
                <p className="text-[13.5px] text-muted">{text}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );

  return (
    <Shell nav={nav} aiConfigured={aiConfigured} crumbs={[{ label: m.common.home }]} wide>
      <section className="relative mb-8 overflow-hidden rounded-[2rem] border-2 border-line bg-surface px-5 pt-6 pb-7 sm:px-8 sm:pt-8">
        <p className="mb-2 text-xs font-bold tracking-wider text-accent uppercase">{m.home.kicker}</p>
        <h1 className="font-display mb-5 max-w-[22ch] text-3xl font-extrabold tracking-tight text-balance sm:text-[40px] sm:leading-[1.08]">
          {m.home.title}
        </h1>
        <div className="flex items-end gap-3 sm:gap-5">
          <Mascot mood={!ready ? "think" : next ? (started ? "happy" : "cheer") : "proud"} size={92} animate className="max-sm:size-[72px]" />
          <div className="relative mb-6 rounded-2xl rounded-es-sm border-2 border-line bg-surface-2 px-4 py-2.5 text-[15px] font-medium">
            {!ready ? (
              <Skeleton className="h-4 w-48" />
            ) : !next ? (
              m.home.greetingDone
            ) : started ? (
              m.home.greetingBack
            ) : (
              m.home.greetingNew
            )}
          </div>
        </div>

        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          {!ready ? (
            <Skeleton className="h-12 w-full rounded-xl sm:w-64" />
          ) : next && nextChapter ? (
            <>
              <ButtonLink href={href(`/chapter/${next.chapterId}/module/${next.id}`)} size="lg" className="sm:min-w-56">
                {started ? m.home.continueLearning : m.home.startLearning} <ForwardArrow className="size-5" />
              </ButtonLink>
              <p className="min-w-0 text-[13.5px] text-muted">
                <span className="block text-xs font-semibold text-subtle">
                  {t(m.home.upNext, { chapter: nextChapter.number, n: next.position })}
                </span>
                <span className="line-clamp-1 font-semibold text-fg">{next.title}</span>
              </p>
            </>
          ) : (
            <ButtonLink href={href(`/chapter/${nav[0].id}`)} size="lg" variant="ghost">
              {m.home.browse}
            </ButtonLink>
          )}
        </div>
      </section>

      <section aria-label={m.game.level} className="mb-10 grid gap-3 md:grid-cols-3">
        {game ? (
          <>
            <LevelCard game={game} />
            <StreakCard game={game} />
            <DailyGoalCard game={game} />
          </>
        ) : (
          <StatCardsSkeleton />
        )}
      </section>

      <div className="mb-10">{game ? <QuestsCard game={game} /> : <Skeleton className="h-[236px] rounded-3xl" />}</div>

      {ready && !started && howItWorks}

      <section className="mb-12" aria-labelledby="learning-path">
        <h2 id="learning-path" className="mb-4 font-display text-xl font-bold">
          {m.home.path}
        </h2>
        {progress ? (
          <LearningPath nav={nav} progress={progress} />
        ) : (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-[420px] rounded-3xl" />
            <Skeleton className="h-16 rounded-3xl" />
          </div>
        )}
      </section>

      {ready && started && howItWorks}
    </Shell>
  );
}
