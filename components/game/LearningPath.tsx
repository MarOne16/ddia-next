"use client";

import Link from "next/link";
import { Check, Lock, Play } from "lucide-react";
import { moduleStats, type ProgressState } from "@/lib/progress";
import { nodeStates, type NodeState } from "@/lib/path";
import type { ChapterNav } from "@/lib/types";
import { useI18n } from "../I18nProvider";
import { DisclosureChevron, ProgressBar, cx } from "../ui";
import { Mascot } from "./Mascot";

// A gentle zig-zag, as a share of the available width.
const OFFSETS = [0, 18, 30, 18, 0, -18, -30, -18];

const nodeStyle: Record<NodeState, string> = {
  done: "bg-success text-on-success border-success",
  current: "bg-accent text-on-accent border-accent animate-pulse-ring",
  started: "bg-surface text-accent-ink border-accent",
  open: "bg-surface text-muted border-line-strong",
  locked: "bg-surface-2 text-subtle border-line border-dashed",
};

/** Every chapter as a winding path of modules: completed, current, in progress and locked (still peekable). */
export function LearningPath({
  nav,
  progress,
  chapterId,
}: {
  nav: ChapterNav[];
  progress: ProgressState;
  /** Show only this chapter (the chapter page), always open. */
  chapterId?: string;
}) {
  const { m, t, href } = useI18n();
  const states = nodeStates(progress, nav);
  const currentChapter = nav.find((c) => c.modules.some((mod) => states.get(`${c.id}/${mod.id}`) === "current"))?.id;

  return (
    <div className="flex flex-col gap-3">
      {nav.map((chapter) => {
        if (chapterId && chapter.id !== chapterId) return null;
        if (!chapter.active) {
          return (
            <div
              key={chapter.id}
              className="flex items-center gap-3 rounded-3xl border-2 border-dashed border-line px-4 py-3 text-subtle"
            >
              <span className="grid size-9 flex-none place-items-center rounded-2xl bg-surface-3 text-sm font-bold">
                {chapter.number}
              </span>
              <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium">{chapter.title}</span>
              <span className="flex items-center gap-1 text-xs font-semibold">
                <Lock className="size-3.5" aria-hidden /> {m.home.comingSoon}
              </span>
            </div>
          );
        }
        const done = chapter.modules.filter((mod) => moduleStats(progress, mod).complete).length;
        const total = chapter.modules.length;
        return (
          <details
            key={chapter.id}
            open={chapterId ? true : chapter.id === (currentChapter ?? nav[0].id)}
            className="group rounded-3xl border-2 border-line bg-surface"
          >
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-3xl px-4 py-3.5 [&::-webkit-details-marker]:hidden">
              <span
                className={cx(
                  "grid size-10 flex-none place-items-center rounded-2xl font-display text-base font-extrabold",
                  done === total ? "bg-success text-on-success" : "bg-accent-soft text-accent-ink",
                )}
              >
                {done === total ? <Check className="size-5" strokeWidth={3} aria-hidden /> : chapter.number}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-[16px] font-bold">{chapter.title}</span>
                <span className="mt-1 flex items-center gap-2.5">
                  <ProgressBar pct={Math.round((done / total) * 100)} className="max-w-48 flex-1" tone="success" />
                  <span className="text-xs text-subtle tabular-nums">{t(m.home.modulesDone, { done, total })}</span>
                </span>
              </span>
              <DisclosureChevron className="size-4 text-subtle" />
            </summary>

            <ol className="flex flex-col gap-1 overflow-hidden px-3 pt-2 pb-6 [--path-amp:0.3] sm:px-4 sm:[--path-amp:1]">
              {chapter.modules.map((mod, i) => {
                const state = states.get(`${chapter.id}/${mod.id}`) ?? "open";
                const s = moduleStats(progress, mod);
                const offset = OFFSETS[i % OFFSETS.length];
                return (
                  <li key={mod.id} className="flex justify-center">
                    <div className="flex w-full max-w-md items-center" style={{ transform: `translateX(calc(${offset}% * var(--path-dir, 1) * var(--path-amp, 1)))` }}>
                      <Link
                        href={href(`/chapter/${chapter.id}/module/${mod.id}`)}
                        aria-label={`${t(m.common.moduleN, { n: mod.position })}: ${mod.title}. ${m.home.node[state]}`}
                        className="group/node flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-1.5 transition hover:bg-surface-2"
                      >
                        <span
                          className={cx(
                            "relative grid size-14 flex-none place-items-center rounded-full border-[3px] font-display text-lg font-extrabold shadow-pop transition group-hover/node:-translate-y-0.5",
                            nodeStyle[state],
                          )}
                          aria-hidden
                        >
                          {state === "done" ? (
                            <Check className="size-6" strokeWidth={3} />
                          ) : state === "current" ? (
                            <Play className="size-6 translate-x-0.5 fill-current rtl:-translate-x-0.5 rtl:-scale-x-100" />
                          ) : state === "locked" ? (
                            <Lock className="size-5" />
                          ) : (
                            mod.position
                          )}
                          {state === "started" && (
                            <span className="absolute -end-1 -bottom-1 rounded-full bg-accent px-1.5 text-[10px] leading-4 text-on-accent tabular-nums">
                              {s.answered}/{s.total}
                            </span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cx("block text-[14.5px] leading-snug font-semibold", state === "locked" && "text-muted")}>
                            {mod.title}
                          </span>
                          <span
                            className={cx(
                              "text-xs font-semibold",
                              state === "current" ? "text-accent" : state === "done" ? "text-success" : "text-subtle",
                            )}
                          >
                            {state === "locked" ? m.home.node.open : m.home.node[state]}
                          </span>
                        </span>
                      </Link>
                      {state === "current" && <Mascot mood="happy" size={52} animate className="max-sm:hidden" />}
                    </div>
                  </li>
                );
              })}
            </ol>
          </details>
        );
      })}
    </div>
  );
}
