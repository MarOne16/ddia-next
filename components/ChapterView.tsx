"use client";

import { chapterStats, useProgress } from "@/lib/progress";
import type { ChapterNav, ModuleSummary } from "@/lib/types";
import { useI18n } from "./I18nProvider";
import { LearningPath } from "./game/LearningPath";
import { Shell } from "./Shell";
import { ProgressBar, Skeleton, Tag } from "./ui";

export function ChapterView({
  nav,
  aiConfigured,
  chapter,
}: {
  nav: ChapterNav[];
  aiConfigured: boolean;
  chapter: { id: string; number: number; title: string; overviewHtml: string[]; modules: ModuleSummary[] };
}) {
  const { m, t, href } = useI18n();
  const progress = useProgress();
  const stats = chapterStats(progress, chapter.modules);

  return (
    <Shell
      nav={nav}
      aiConfigured={aiConfigured}
      crumbs={[{ label: m.common.home, href: href("/") }, { label: chapter.title }]}
      wide
    >
      <header className="mb-10">
        <p className="mb-3 text-xs font-semibold tracking-wider text-accent uppercase">
          {t(m.common.chapterN, { n: chapter.number })}
        </p>
        <h1 className="font-display mb-5 text-3xl font-bold tracking-tight text-balance sm:text-4xl">{chapter.title}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[220px] max-w-[420px] flex-1">
            <div className="mb-1.5 flex justify-between text-[13px] text-muted">
              <span>{t(m.chapter.modulesComplete, { done: stats.completedModules, total: stats.moduleCount })}</span>
              <strong className="font-semibold text-fg tabular-nums">{stats.pct}%</strong>
            </div>
            <ProgressBar pct={stats.pct} label={m.chapter.progressLabel} />
          </div>
          <Tag>{t(m.chapter.questions, { answered: stats.answered, total: stats.total })}</Tag>
        </div>
      </header>

      <section className="mb-12">
        <h2 className="mb-4 font-display text-xl font-bold">{m.chapter.modules}</h2>
        {progress ? (
          <LearningPath nav={nav} progress={progress} chapterId={chapter.id} />
        ) : (
          <Skeleton className="h-[420px] rounded-3xl" />
        )}
      </section>

      {chapter.overviewHtml.length > 0 && (
        <section>
          <h2 className="mb-4 font-display text-xl font-bold">{m.chapter.about}</h2>
          <div className="rounded-3xl border-2 border-line bg-surface p-6">
            {chapter.overviewHtml.map((html, i) => (
              <div key={i} className="md md-sm [&+&]:mt-4" dangerouslySetInnerHTML={{ __html: html }} />
            ))}
          </div>
        </section>
      )}
    </Shell>
  );
}
