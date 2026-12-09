"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, CircleHelp, Lightbulb, MessageSquareText, PenLine, Sparkles, X } from "lucide-react";
import { useI18n } from "./I18nProvider";
import { buttonClass, iconButton } from "./ui";

const stepIcons = [MessageSquareText, PenLine, Sparkles, BookOpen];

/** Header button that opens a short guide to how the platform works and how to learn with it. */
export function HelpButton() {
  const { m } = useI18n();
  const h = m.help;
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={iconButton}
        onClick={() => setOpen(true)}
        aria-label={h.open}
        aria-haspopup="dialog"
        title={h.open}
      >
        <CircleHelp className="size-[18px]" />
      </button>

      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        aria-labelledby="help-title"
        className="m-auto max-h-[min(88vh,760px)] w-[min(640px,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-0 text-fg shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-surface px-6 py-4">
          <div>
            <h2 id="help-title" className="text-lg font-semibold">
              {h.title}
            </h2>
            <p className="mt-0.5 text-[13.5px] text-muted">{h.intro}</p>
          </div>
          <button type="button" className={iconButton} onClick={() => setOpen(false)} aria-label={m.module.close}>
            <X className="size-[18px]" />
          </button>
        </div>

        <div className="space-y-7 px-6 py-5">
          <section>
            <h3 className="mb-3 text-[15px] font-semibold">{h.loopTitle}</h3>
            <ol className="space-y-3">
              {h.steps.map(({ title, text }, i) => {
                const Icon = stepIcons[i] ?? Sparkles;
                return (
                  <li key={title} className="flex gap-3">
                    <span className="grid size-8 flex-none place-items-center rounded-lg bg-accent-soft text-accent-ink">
                      <Icon className="size-4" />
                    </span>
                    <div>
                      <h4 className="text-[14px] font-semibold">
                        {i + 1}. {title}
                      </h4>
                      <p className="text-[13.5px] text-muted">{text}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <section>
            <h3 className="mb-3 text-[15px] font-semibold">{h.anatomyTitle}</h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {h.sections.map(({ icon, title, text }) => (
                <li key={title} className="rounded-xl border border-line bg-surface-2 p-3">
                  <div className="mb-0.5 text-[13.5px] font-semibold">
                    <span aria-hidden>{icon}</span> {title}
                  </div>
                  <p className="text-[13px] text-muted">{text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="mb-2 text-[15px] font-semibold">{h.scoringTitle}</h3>
            <p className="mb-2 text-[13.5px] text-muted">{h.scoringText}</p>
            <ol className="flex flex-wrap gap-1.5 text-[12.5px]">
              {m.question.scoreLabels.slice(1).map((label, i) => (
                <li key={label} className="rounded-full border border-line bg-surface-2 px-2.5 py-1">
                  <strong className="font-semibold tabular-nums">{i + 1}</strong> · {label}
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-xl bg-accent-soft p-4">
            <h3 className="mb-2 flex items-center gap-2 text-[15px] font-semibold text-accent-ink">
              <Lightbulb className="size-4" /> {h.tipsTitle}
            </h3>
            <ul className="list-disc space-y-1.5 ps-5 text-[13.5px]">
              {h.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </section>
        </div>

        <div className="sticky bottom-0 flex justify-end border-t border-line bg-surface px-6 py-3">
          <button type="button" className={buttonClass("primary", "md")} onClick={() => setOpen(false)}>
            {h.gotIt}
          </button>
        </div>
      </dialog>
    </>
  );
}
