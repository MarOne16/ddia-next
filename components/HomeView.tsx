"use client";

import { ArrowRight, MessageSquareText, PenLine, Sparkles } from "lucide-react";
import { chapterStats, moduleStats, resetProgress, streak, useProgress } from "@/lib/progress";
import type { ChapterNav } from "@/lib/types";
import { ModuleList } from "./ModuleList";
import { Shell } from "./Shell";
import { Button, ButtonLink, ProgressBar } from "./ui";

const steps = [
  { icon: MessageSquareText, title: "Read the scenario", text: "A short, realistic situation: a slow dashboard, a compliance request, a scaling decision." },
  { icon: PenLine, title: "Make the call", text: "Write your reasoning in your own words. The next section stays locked until you answer." },
  { icon: Sparkles, title: "Compare and learn", text: "Get a score with strengths and gaps, then see the reference answer." },
];

export function HomeView({ nav, aiConfigured }: { nav: ChapterNav[]; aiConfigured: boolean }) {
  const progress = useProgress();
  const chapter = nav.find((c) => c.active)!;
  const stats = chapterStats(progress, chapter.modules);
  const next = chapter.modules.find((m) => !moduleStats(progress, m).complete);
  const started = stats.answered > 0;

  const onReset = () => {
    if (window.confirm("Reset all saved progress? This can't be undone.")) resetProgress();
  };

  return (
    <Shell nav={nav} aiConfigured={aiConfigured} crumbs={[{ label: "Home" }]} wide>
      <section className="pt-2 pb-10">
        <p className="mb-3 text-xs font-semibold tracking-wider text-accent uppercase">Interactive edition</p>
        <h1 className="mb-4 text-4xl font-bold tracking-tight text-balance sm:text-[46px] sm:leading-[1.1]">
          Designing Data&#8209;Intensive Applications
        </h1>
        <p className="mb-7 max-w-[60ch] text-[17px] text-muted">
          Learn the trade-offs by making them. Each module puts you in a realistic architecture scenario. You write your
          answer, get feedback on it, and then see the reasoning.
        </p>
        <div className="flex flex-wrap gap-2.5">
          {next ? (
            <ButtonLink href={`/chapter/${chapter.id}/module/${next.id}`} size="lg">
              <span className="max-w-[60vw] truncate">
                {started ? `Continue: ${next.title.replace(/^Module \d+:\s*/, "")}` : "Start Chapter 1"}
              </span>
              <ArrowRight className="size-4" />
            </ButtonLink>
          ) : (
            <ButtonLink href={`/chapter/${chapter.id}`} size="lg">
              Review Chapter 1 <ArrowRight className="size-4" />
            </ButtonLink>
          )}
          <ButtonLink href={`/chapter/${chapter.id}`} variant="ghost" size="lg">
            Browse modules
          </ButtonLink>
        </div>
      </section>

      <section aria-label="Your progress" className="mb-12 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Chapter 1 progress" value={`${stats.pct}%`}>
          <ProgressBar pct={stats.pct} className="mt-auto" />
        </Stat>
        <Stat label="Modules completed" value={stats.completedModules} of={stats.moduleCount} />
        <Stat label="Questions answered" value={stats.answered} of={stats.total} />
        <Stat label="Current streak" value={streak(progress)} suffix=" days" />
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-lg font-semibold">How it works</h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
              <span className="grid size-8 flex-none place-items-center rounded-lg bg-accent-soft text-accent-ink">
                <Icon className="size-4" />
              </span>
              <div>
                <h3 className="mb-1 text-[14.5px] font-semibold">{title}</h3>
                <p className="text-[13.5px] text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mb-12">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold">{chapter.title}</h2>
          <a href={`/chapter/${chapter.id}`} className="text-sm font-medium text-accent hover:text-accent-hover">
            Chapter overview →
          </a>
        </div>
        <ModuleList modules={chapter.modules} progress={progress} />
      </section>

      <footer className="flex justify-center border-t border-line pt-4">
        <Button variant="subtle" size="sm" onClick={onReset} className="hover:bg-danger-soft hover:text-danger">
          Reset progress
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
