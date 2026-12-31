"use client";

import { useMemo, useRef, useState } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { AlertCircle, Check, Lock, RotateCcw, Sprout, Zap } from "lucide-react";
import { dispatch } from "@/lib/game/client";
import type { ModuleInfo, Reward } from "@/lib/game/engine";
import { answerKey, saveAnswer, type SavedAnswer } from "@/lib/progress";
import { GAME } from "@/lib/game/config";
import type { GradeResult } from "@/lib/types";
import { useI18n } from "./I18nProvider";
import { rewardText } from "./game/rewardText";
import { Mascot } from "./game/Mascot";
import { Button, DisclosureChevron, Tag, cx } from "./ui";

const MIN = 50;

function Markdown({ text, className }: { text: string; className?: string }) {
  // Grader output comes from an LLM, so sanitize before rendering.
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(text, { async: false }) as string), [text]);
  return <div className={cx("md md-sm", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function QuestionCard({
  module,
  id,
  number,
  promptHtml,
  kicker,
  saved,
  locked,
}: {
  module: ModuleInfo;
  id: string;
  number: number;
  promptHtml: string;
  kicker: string;
  saved: SavedAnswer | undefined;
  locked: boolean;
}) {
  const { m, t, locale } = useI18n();
  const q = m.question;
  const [draft, setDraft] = useState(saved?.answer ?? "");
  const [editing, setEditing] = useState(!saved);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [earned, setEarned] = useState<Reward[]>([]);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const length = draft.trim().length;
  const { chapterId, moduleId } = module;

  if (locked) {
    return (
      <div className="my-6 flex min-h-20 items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-line-strong bg-surface-2 px-4 text-[13px] font-medium text-muted">
        <Lock className="size-3.5" /> {t(q.locked, { n: number })}
      </div>
    );
  }

  const submit = async () => {
    if (length < MIN || pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapterId, moduleId, questionId: id, answer: draft.trim(), lang: locale }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || q.submitFailed);
      const result = data as GradeResult;
      saveAnswer(answerKey(chapterId, moduleId, id), {
        ...result,
        answer: draft.trim(),
        answeredAt: new Date().toISOString(),
      });
      // XP is decided by the pure game rules; the reward ledger makes a double submit harmless.
      const rewards = dispatch({ type: "answer", module, questionId: id, score: result.score });
      setEarned(rewards.filter((r) => r.type === "correct" || r.type === "combo" || r.type === "mistake"));
      setEditing(false);
      requestAnimationFrame(() => feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : q.networkError);
    } finally {
      setPending(false);
    }
  };

  const active = editing && !saved;

  return (
    <section
      className={cx(
        "animate-rise my-6 rounded-3xl border-2 bg-surface p-4 shadow-pop transition sm:p-5",
        active ? "border-accent/50 ring-4 ring-accent-soft" : "border-line",
      )}
      aria-labelledby={`${id}-label`}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <span
          id={`${id}-label`}
          className={cx("text-xs font-semibold tracking-wider uppercase", saved ? "text-subtle" : "text-accent")}
        >
          {kicker} · {t(q.label, { n: number })}
        </span>
        {saved ? <Tag tone="success">{q.answered}</Tag> : <Tag>{q.open}</Tag>}
      </div>

      <div className="md mb-4 text-[15.5px]" dangerouslySetInnerHTML={{ __html: promptHtml }} />

      {editing ? (
        <>
          <label className="block">
            <span className="sr-only">{q.yourAnswer}</span>
            <textarea
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = `${Math.max(140, e.target.scrollHeight + 2)}px`;
              }}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  submit();
                }
              }}
              disabled={pending}
              rows={6}
              dir="auto"
              placeholder={t(q.placeholder, { min: MIN })}
              className="block min-h-[140px] w-full resize-y rounded-2xl border-2 border-line bg-bg px-3.5 py-3 text-[15px] leading-relaxed placeholder:text-subtle focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none disabled:opacity-70"
            />
          </label>
          <div className="mt-2 flex items-center gap-2.5">
            <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
              <div
                className={cx("h-full transition-all duration-300", length >= MIN ? "bg-success" : "bg-warn")}
                style={{ width: `${Math.min(100, (length / MIN) * 100)}%` }}
              />
            </div>
            <span className="text-xs text-subtle tabular-nums">{length < MIN ? `${length}/${MIN}` : t(q.chars, { n: length })}</span>
          </div>
          <div className="mt-3.5 flex items-center justify-end gap-3">
            <span className="text-xs text-subtle max-sm:hidden">
              <Kbd>⌘</Kbd>
              <Kbd>Enter</Kbd> {q.toSubmit}
            </span>
            {saved && (
              <Button variant="ghost" onClick={() => (setEditing(false), setDraft(saved.answer))} disabled={pending}>
                {q.cancel}
              </Button>
            )}
            <Button onClick={submit} disabled={length < MIN || pending} className="max-sm:w-full">
              {pending ? (
                <>
                  <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                  {q.evaluating}
                </>
              ) : saved ? (
                q.resubmit
              ) : (
                q.submit
              )}
            </Button>
          </div>
        </>
      ) : (
        saved && (
          <div dir="auto" className="rounded-xl bg-surface-2 px-3.5 py-3 text-[14.5px] whitespace-pre-wrap [overflow-wrap:anywhere] text-muted">
            {saved.answer}
          </div>
        )
      )}

      {error && !pending && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border-2 border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm">
          <AlertCircle className="size-4 flex-none text-danger" aria-hidden />
          <span className="min-w-0 flex-1">{error}</span>
          <Button size="sm" variant="ghost" onClick={submit} disabled={length < MIN}>
            <RotateCcw className="size-3.5" aria-hidden /> {q.retry}
          </Button>
        </div>
      )}

      {pending && (
        <div className="mt-5 flex items-center gap-3.5 border-t border-line pt-5" aria-live="polite">
          <span className="skeleton size-13 flex-none rounded-full" />
          <span className="grid flex-1 gap-2">
            <span className="skeleton h-2.5 rounded-full" />
            <span className="skeleton h-2.5 w-3/5 rounded-full" />
          </span>
          <span className="sr-only">{q.evaluatingSr}</span>
        </div>
      )}

      {saved && !pending && (
        <div ref={feedbackRef} className="animate-rise mt-5 border-t border-line pt-5">
          <div className="mb-3.5 flex items-center gap-3.5">
            {saved.score ? (
              <ScoreRing score={saved.score} label={t(q.scoreAria, { score: saved.score })} />
            ) : (
              <span className="inline-flex h-6 items-center rounded-full bg-surface-2 px-2.5 text-xs font-semibold text-muted">
                {q.reference}
              </span>
            )}
            <div className="min-w-0 flex-1">
              {saved.score && (
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {saved.score >= GAME.scoring.correctScore ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs text-success">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden /> {q.correctMark}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-soft px-2 py-0.5 text-xs text-violet">
                      <Sprout className="size-3.5" aria-hidden /> {q.notYetMark}
                    </span>
                  )}
                  {q.scoreLabels[saved.score]}
                </p>
              )}
              {saved.warning && <p className="text-[13px] text-warn">{saved.warning}</p>}
            </div>
            {!editing && (
              <Button variant="subtle" size="sm" onClick={() => setEditing(true)}>
                <RotateCcw className="size-3.5" /> {q.revise}
              </Button>
            )}
          </div>

          {earned.some((r) => r.type !== "mistake") && (
            <div className="mb-4 flex flex-wrap gap-2">
              {earned
                .filter((r) => r.type !== "mistake")
                .map((r, i) => (
                  <span
                    key={i}
                    className="animate-pop inline-flex items-center gap-1.5 rounded-full border-2 border-xp/60 bg-xp-soft px-3 py-1 text-[13px] font-bold text-xp-ink"
                    style={{ animationDelay: `${i * 120}ms` }}
                  >
                    <Zap className="size-3.5" aria-hidden /> {rewardText(m, r)}
                  </span>
                ))}
            </div>
          )}
          {saved.score !== null && saved.score < GAME.scoring.correctScore && (
            <div className="mb-4 flex items-center gap-3 rounded-2xl bg-violet-soft px-3.5 py-2.5 text-[14px]">
              <Mascot mood="oops" size={40} />
              <span>
                {earned.find((r) => r.type === "mistake") ? `${rewardText(m, earned.find((r) => r.type === "mistake")!)} ` : ""}
                {q.keepGoing}
              </span>
            </div>
          )}

          {saved.feedback && <Markdown text={saved.feedback} className="mb-4" />}

          {!saved.fallbackUsed && (
            <div className="mb-3.5 grid gap-3 sm:grid-cols-2">
              <FeedbackList title={q.strengths} items={saved.strengths} tone="success" empty={q.nothing} />
              <FeedbackList title={q.toImprove} items={saved.keyMissing} tone="warn" empty={q.nothing} />
            </div>
          )}

          <details className="group rounded-xl border border-line bg-bg" open={saved.fallbackUsed}>
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              <DisclosureChevron className="size-4 text-subtle" />
              {q.referenceAnswer}
            </summary>
            <Markdown text={saved.correctAnswer} className="px-4 pb-4" />
          </details>
        </div>
      )}
    </section>
  );
}

function ScoreRing({ score, label }: { score: number; label: string }) {
  const c = 2 * Math.PI * 30;
  const color = score >= 4 ? "var(--success)" : score === 3 ? "var(--warn)" : "var(--danger)";
  return (
    <div className="relative size-14 flex-none" aria-label={label}>
      <svg viewBox="0 0 72 72" className="size-full -rotate-90">
        <circle cx="36" cy="36" r="30" fill="none" strokeWidth="6" stroke="var(--surface-3)" />
        <circle
          cx="36"
          cy="36"
          r="30"
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          stroke={color}
          strokeDasharray={`${(score / 5) * c} ${c}`}
          className="transition-[stroke-dasharray] duration-1000"
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-lg font-bold tabular-nums">{score}</span>
    </div>
  );
}

function FeedbackList({
  title,
  items,
  tone,
  empty,
}: {
  title: string;
  items: string[];
  tone: "success" | "warn";
  empty: string;
}) {
  return (
    <div className={cx("rounded-xl px-4 py-3.5", tone === "success" ? "bg-success-soft" : "bg-warn-soft")}>
      <h4
        className={cx(
          "mb-2 text-xs font-semibold tracking-wider uppercase",
          tone === "success" ? "text-success" : "text-warn",
        )}
      >
        {title}
      </h4>
      {items.length ? (
        <ul className="list-disc space-y-1 ps-4 text-sm leading-snug">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-subtle italic">{empty}</p>
      )}
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="mx-px inline-block min-w-5 rounded border border-b-2 border-line bg-surface-2 px-1 text-center font-sans text-[11px] text-muted">
      {children}
    </kbd>
  );
}
