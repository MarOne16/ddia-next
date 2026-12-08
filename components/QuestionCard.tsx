"use client";

import { useMemo, useRef, useState } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { ChevronRight, Lock, RotateCcw } from "lucide-react";
import { answerKey, saveAnswer, type SavedAnswer } from "@/lib/progress";
import type { GradeResult } from "@/lib/types";
import { Button, Tag, cx } from "./ui";

const MIN = 50;

function Markdown({ text, className }: { text: string; className?: string }) {
  // Grader output comes from an LLM, so sanitize before rendering.
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(text, { async: false }) as string), [text]);
  return <div className={cx("md md-sm", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function QuestionCard({
  chapterId,
  moduleId,
  id,
  number,
  promptHtml,
  kicker,
  saved,
  locked,
  onError,
}: {
  chapterId: string;
  moduleId: string;
  id: string;
  number: number;
  promptHtml: string;
  kicker: string;
  saved: SavedAnswer | undefined;
  locked: boolean;
  onError: (message: string) => void;
}) {
  const [draft, setDraft] = useState(saved?.answer ?? "");
  const [editing, setEditing] = useState(!saved);
  const [pending, setPending] = useState(false);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const length = draft.trim().length;

  if (locked) {
    return (
      <div className="my-6 flex min-h-20 items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-surface-2 px-4 text-[13px] font-medium text-muted">
        <Lock className="size-3.5" /> Question {number} unlocks after the previous one
      </div>
    );
  }

  const submit = async () => {
    if (length < MIN || pending) return;
    setPending(true);
    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapterId, moduleId, questionId: id, answer: draft.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Couldn't submit your answer.");
      saveAnswer(answerKey(chapterId, moduleId, id), {
        ...(data as GradeResult),
        answer: draft.trim(),
        answeredAt: new Date().toISOString(),
      });
      setEditing(false);
      requestAnimationFrame(() => feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    } catch (err) {
      onError(err instanceof Error ? err.message : "Network error. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const active = editing && !saved;

  return (
    <section
      className={cx(
        "animate-rise my-6 rounded-2xl border bg-surface p-4 shadow-sm transition sm:p-5",
        active ? "border-accent/50 ring-4 ring-accent-soft" : "border-line",
      )}
      aria-labelledby={`${id}-label`}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <span
          id={`${id}-label`}
          className={cx("text-xs font-semibold tracking-wider uppercase", saved ? "text-subtle" : "text-accent")}
        >
          {kicker} · Question {number}
        </span>
        {saved ? <Tag tone="success">Answered</Tag> : <Tag>Open</Tag>}
      </div>

      <div className="md mb-4 text-[15.5px]" dangerouslySetInnerHTML={{ __html: promptHtml }} />

      {editing ? (
        <>
          <label className="block">
            <span className="sr-only">Your answer</span>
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
              placeholder="Explain your reasoning… (at least 50 characters)"
              className="block min-h-[140px] w-full resize-y rounded-xl border border-line bg-bg px-3.5 py-3 text-[15px] leading-relaxed placeholder:text-subtle focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none disabled:opacity-70"
            />
          </label>
          <div className="mt-2 flex items-center gap-2.5">
            <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
              <div
                className={cx("h-full transition-all duration-300", length >= MIN ? "bg-success" : "bg-warn")}
                style={{ width: `${Math.min(100, (length / MIN) * 100)}%` }}
              />
            </div>
            <span className="text-xs text-subtle tabular-nums">{length < MIN ? `${length}/${MIN}` : `${length} chars`}</span>
          </div>
          <div className="mt-3.5 flex items-center justify-end gap-3">
            <span className="text-xs text-subtle max-sm:hidden">
              <Kbd>⌘</Kbd>
              <Kbd>Enter</Kbd> to submit
            </span>
            {saved && (
              <Button variant="ghost" onClick={() => (setEditing(false), setDraft(saved.answer))} disabled={pending}>
                Cancel
              </Button>
            )}
            <Button onClick={submit} disabled={length < MIN || pending} className="max-sm:w-full">
              {pending ? (
                <>
                  <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                  Evaluating…
                </>
              ) : saved ? (
                "Resubmit"
              ) : (
                "Submit answer"
              )}
            </Button>
          </div>
        </>
      ) : (
        saved && (
          <div className="rounded-xl bg-surface-2 px-3.5 py-3 text-[14.5px] whitespace-pre-wrap text-muted">
            {saved.answer}
          </div>
        )
      )}

      {pending && (
        <div className="mt-5 flex items-center gap-3.5 border-t border-line pt-5" aria-live="polite">
          <span className="skeleton size-13 flex-none rounded-full" />
          <span className="grid flex-1 gap-2">
            <span className="skeleton h-2.5 rounded-full" />
            <span className="skeleton h-2.5 w-3/5 rounded-full" />
          </span>
          <span className="sr-only">Evaluating your answer…</span>
        </div>
      )}

      {saved && !pending && (
        <div ref={feedbackRef} className="animate-rise mt-5 border-t border-line pt-5">
          <div className="mb-3.5 flex items-center gap-3.5">
            {saved.score ? (
              <ScoreRing score={saved.score} />
            ) : (
              <span className="inline-flex h-6 items-center rounded-full bg-surface-2 px-2.5 text-xs font-semibold text-muted">
                Reference
              </span>
            )}
            <div className="min-w-0 flex-1">
              {saved.score && <p className="text-sm font-semibold">{scoreLabel(saved.score)}</p>}
              {saved.warning && <p className="text-[13px] text-warn">{saved.warning}</p>}
            </div>
            {!editing && (
              <Button variant="subtle" size="sm" onClick={() => setEditing(true)}>
                <RotateCcw className="size-3.5" /> Revise
              </Button>
            )}
          </div>

          {saved.feedback && <Markdown text={saved.feedback} className="mb-4" />}

          {!saved.fallbackUsed && (
            <div className="mb-3.5 grid gap-3 sm:grid-cols-2">
              <FeedbackList title="Strengths" items={saved.strengths} tone="success" />
              <FeedbackList title="To improve" items={saved.keyMissing} tone="warn" />
            </div>
          )}

          <details className="group rounded-xl border border-line bg-bg" open={saved.fallbackUsed}>
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              <ChevronRight className="size-4 text-subtle transition-transform group-open:rotate-90" />
              Reference answer
            </summary>
            <Markdown text={saved.correctAnswer} className="px-4 pb-4" />
          </details>
        </div>
      )}
    </section>
  );
}

function scoreLabel(score: number) {
  return ["", "Off track", "Some understanding", "On the right track", "Good answer", "Excellent"][score];
}

function ScoreRing({ score }: { score: number }) {
  const c = 2 * Math.PI * 30;
  const color = score >= 4 ? "var(--success)" : score === 3 ? "var(--warn)" : "var(--danger)";
  return (
    <div className="relative size-14 flex-none" aria-label={`Score ${score} out of 5`}>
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

function FeedbackList({ title, items, tone }: { title: string; items: string[]; tone: "success" | "warn" }) {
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
        <ul className="list-disc space-y-1 pl-4 text-sm leading-snug">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-subtle italic">Nothing to add.</p>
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
