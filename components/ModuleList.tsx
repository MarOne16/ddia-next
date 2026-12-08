"use client";

import Link from "next/link";
import { moduleStats, type ProgressState } from "@/lib/progress";
import type { ModuleSummary } from "@/lib/types";
import { useI18n } from "./I18nProvider";
import { ForwardChevron, ProgressRing, Tag, cx } from "./ui";

export function ModuleList({ modules, progress }: { modules: ModuleSummary[]; progress: ProgressState | null }) {
  const { m, t, plural, href, dir } = useI18n();
  const nudge = dir === "rtl" ? "group-hover:-translate-x-0.5" : "group-hover:translate-x-0.5";
  return (
    <ol className="overflow-hidden rounded-2xl border border-line bg-surface">
      {modules.map((mod) => {
        const s = moduleStats(progress, mod);
        return (
          <li key={mod.id} className="border-line not-first:border-t">
            <Link
              href={href(`/chapter/${mod.chapterId}/module/${mod.id}`)}
              className="group flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-surface-2"
            >
              <ProgressRing pct={s.pct} done={s.complete}>
                {mod.position}
              </ProgressRing>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14.5px] font-medium">{mod.title}</span>
                <span className="text-[12.5px] text-subtle">
                  {plural(m.moduleList.prompts, s.total)}
                  {mod.estimatedMinutes && ` · ${t(m.common.minutes, { n: mod.estimatedMinutes })}`}
                </span>
              </span>
              <span className="max-sm:hidden">
                {!progress ? null : s.complete ? (
                  <Tag tone="success">{m.moduleList.completed}</Tag>
                ) : s.answered ? (
                  <Tag tone="accent">
                    {s.answered}/{s.total}
                  </Tag>
                ) : (
                  <Tag>{m.moduleList.notStarted}</Tag>
                )}
              </span>
              <ForwardChevron className={cx("size-4 text-subtle transition group-hover:text-fg", nudge)} />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
