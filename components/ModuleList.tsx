"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { moduleStats, type ProgressState } from "@/lib/progress";
import type { ModuleSummary } from "@/lib/types";
import { ProgressRing, Tag } from "./ui";

export function ModuleList({ modules, progress }: { modules: ModuleSummary[]; progress: ProgressState | null }) {
  return (
    <ol className="overflow-hidden rounded-2xl border border-line bg-surface">
      {modules.map((m) => {
        const s = moduleStats(progress, m);
        return (
          <li key={m.id} className="border-line not-first:border-t">
            <Link
              href={`/chapter/${m.chapterId}/module/${m.id}`}
              className="group flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-surface-2"
            >
              <ProgressRing pct={s.pct} done={s.complete}>
                {m.position}
              </ProgressRing>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14.5px] font-medium">{m.title.replace(/^Module \d+:\s*/, "")}</span>
                <span className="text-[12.5px] text-subtle">
                  {s.total} prompt{s.total === 1 ? "" : "s"}
                  {m.estimatedMinutes && ` · ${m.estimatedMinutes}`}
                </span>
              </span>
              <span className="max-sm:hidden">
                {!progress ? null : s.complete ? (
                  <Tag tone="success">Completed</Tag>
                ) : s.answered ? (
                  <Tag tone="accent">
                    {s.answered}/{s.total}
                  </Tag>
                ) : (
                  <Tag>Not started</Tag>
                )}
              </span>
              <ChevronRight className="size-4 text-subtle transition group-hover:translate-x-0.5 group-hover:text-fg" />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
