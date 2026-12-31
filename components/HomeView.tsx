"use client";

import { MessageSquareText, PenLine, Sparkles } from "lucide-react";
import { chapterStats, moduleStats, resetProgress, streak, useProgress } from "@/lib/progress";
import type { ChapterNav } from "@/lib/types";
import { useI18n } from "./I18nProvider";
import { ModuleList } from "./ModuleList";
import { Shell } from "./Shell";
import { Button, ButtonLink, ForwardArrow, ProgressBar } from "./ui";

const stepIcons = [MessageSquareText, PenLine, Sparkles];

export function HomeView({ nav, aiConfigured }: { nav: ChapterNav[]; aiConfigured: boolean }) {
  const { m, t, plural, href } = useI18n();
  const progress = useProgress();
  const chapter = nav.find((c) => c.active)!;
  const stats = chapterStats(progress, chapter.modules);
  const next = chapter.modules.find((mod) => !moduleStats(progress, mod).complete);
  const started = stats.answered > 0;
  const days = streak(progress);

  const onReset = () => {
    if (window.confirm(m.home.resetConfirm)) resetProgress();
  };

  return (
    <Shell nav={nav} aiConfigured={aiConfigured} crumbs={[{ label: m.common.home }]} wide>
      <section className="pt-2 pb-10">
        <p className="mb-3 text-xs font-semibold tracking-wider text-accent uppercase">{m.home.kicker}</p>
        <h1 className="font-display mb-4 text-4xl font-bold tracking-tight text-balance sm:text-[46px] sm:leading-[1.1]">
          {m.home.title}
        </h1>
        <p className="mb-7 max-w-[60ch] text-[17px] text-muted">{m.home.intro}</p>
        <div className="flex flex-wrap gap-2.5">
          {next ? (
            <ButtonLink href={href(`/chapter/${chapter.id}/module/${next.id}`)} size="lg">
              <span className="max-w-[60vw] truncate">
                {started ? t(m.home.continue, { title: next.title }) : m.home.start}
              </span>
              <ForwardArrow className="size-4" />
            </ButtonLink>
          ) : (
            <ButtonLink href={href(`/chapter/${chapter.id}`)} size="lg">
              {m.home.review} <ForwardArrow className="size-4" />
            </ButtonLink>
          )}
          <ButtonLink href={href(`/chapter/${chapter.id}`)} variant="ghost" size="lg">
            {m.home.browse}
          </ButtonLink>
        </div>
      </section>

      <section aria-label={m.home.yourProgress} className="mb-12 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={m.home.chapterProgress} value={`${stats.pct}%`}>
          <ProgressBar pct={stats.pct} className="mt-auto" />
        </Stat>
        <Stat label={m.home.modulesCompleted} value={stats.completedModules} of={stats.moduleCount} />
        <Stat label={m.home.questionsAnswered} value={stats.answered} of={stats.total} />
        <Stat label={m.home.currentStreak} value={days} suffix={plural(m.home.days, days)} />
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-lg font-semibold">{m.home.howItWorks}</h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {m.home.steps.map(({ title, text }, i) => {
            const Icon = stepIcons[i];
            return (
              <li key={title} className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
                <span className="grid size-8 flex-none place-items-center rounded-lg bg-accent-soft text-accent-ink">
                  <Icon className="size-4" />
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

      <section className="mb-12">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold">{chapter.title}</h2>
          <a
            href={href(`/chapter/${chapter.id}`)}
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:text-accent-hover"
          >
            {m.home.chapterOverviewLink} <ForwardArrow className="size-3.5" />
          </a>
        </div>
        <ModuleList modules={chapter.modules} progress={progress} />
      </section>

      <footer className="flex justify-center border-t border-line pt-4">
        <Button variant="subtle" size="sm" onClick={onReset} className="hover:bg-danger-soft hover:text-danger">
          {m.home.reset}
        </Button>
      </footer>
    </Shell>
  );
}

function Stat({
  label,
  value,
  of,
  suffix,
  children,
}: {
  label: string;
  value: string | number;
  of?: number;
  suffix?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface p-4">
      <span className="text-[12.5px] text-subtle">{label}</span>
      <strong className="text-[26px] font-semibold tracking-tight tabular-nums">
        {value}
        {of !== undefined && <small className="text-sm font-medium text-subtle">/{of}</small>}
        {suffix && <small className="text-sm font-medium text-subtle">{suffix}</small>}
      </strong>
      {children}
    </div>
  );
}
