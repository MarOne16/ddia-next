"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, Copy, Flag, Ghost, RotateCcw, Sprout, Swords, Timer, Users } from "lucide-react";
import { GAME } from "@/lib/game/config";
import { decodeChallenge, encodeChallenge, sanitizeNickname, type Challenge } from "@/lib/game/challenge";
import { dispatch, updateSettings, useGame } from "@/lib/game/client";
import { moduleKey } from "@/lib/game/engine";
import { compareRuns, summarizeRun, type RunSummary } from "@/lib/game/runs";
import type { Run } from "@/lib/game/state";
import { toModuleInfo } from "@/lib/path";
import type { ChapterNav, GradeResult, ModuleSummary } from "@/lib/types";
import { Mascot } from "./game/Mascot";
import { useI18n } from "./I18nProvider";
import { Shell } from "./Shell";
import { Button, ButtonLink, ProgressBar, Skeleton, cx } from "./ui";

const MIN = 50;

type Question = { id: string; promptHtml: string };
type Phase = "intro" | "writing" | "grading" | "result" | "done";
type Rival = { summary: RunSummary; label: string; kind: "friend" | "ghost" };

export function formatTime(ms: number) {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function RaceView({
  nav,
  aiConfigured,
  chapterTitle,
  chapterNumber,
  module,
  questions,
}: {
  nav: ChapterNav[];
  aiConfigured: boolean;
  chapterTitle: string;
  chapterNumber: number;
  module: ModuleSummary;
  questions: Question[];
}) {
  const { m, t, href, locale } = useI18n();
  const r = m.race;
  const game = useGame();
  const info = useMemo(() => toModuleInfo(module), [module]);
  const key = moduleKey(info);
  const base = href(`/chapter/${module.chapterId}/module/${module.id}`);

  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [badLink, setBadLink] = useState(false);
  const [timed, setTimed] = useState(false);
  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState("");
  const [scores, setScores] = useState<(number | null)[]>([]);
  const [splits, setSplits] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [run, setRun] = useState<Run | null>(null);
  const [rival, setRival] = useState<Rival | null>(null);
  const [ghostRun, setGhostRun] = useState<Run | null>(null);
  const clock = useRef({ total: 0, since: 0 });
  const recorded = useRef<string | null>(null);
  // State updates land after the click handler returns, so a double click needs a ref guard.
  const busy = useRef(false);

  // A friend's challenge arrives in ?c=. It is decoded and validated here, never trusted.
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("c");
    if (raw === null) return;
    const decoded = decodeChallenge(raw, key, questions.length);
    if (decoded && decoded.total === questions.length) {
      setChallenge(decoded);
      setTimed(decoded.seconds !== null);
    } else setBadLink(true);
  }, [key, questions.length]);

  // The clock only runs while the learner is writing; grading time is never counted.
  useEffect(() => {
    if (phase !== "writing" || !timed) return;
    clock.current.since = performance.now();
    const tick = setInterval(() => setElapsed(clock.current.total + performance.now() - clock.current.since), 250);
    return () => {
      clearInterval(tick);
      clock.current.total += performance.now() - clock.current.since;
      setElapsed(clock.current.total);
    };
  }, [phase, timed]);

  const ghost = game ? (timed ? game.runs[key]?.bestTimed : game.runs[key]?.best) ?? null : null;

  const start = () => {
    // Freeze the opponent now: once this run is saved it may become the new ghost.
    setRival(opponentFor(timed));
    setGhostRun(timed && ghost?.timed ? ghost : null);
    clock.current = { total: 0, since: 0 };
    recorded.current = null;
    setScores([]);
    setSplits([]);
    setIndex(0);
    setDraft("");
    setElapsed(0);
    setRun(null);
    setError(null);
    setPhase("writing");
  };

  const submit = async () => {
    if (draft.trim().length < MIN || phase !== "writing" || busy.current) return;
    busy.current = true;
    setPhase("grading"); // stops the clock
    setError(null);
    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapterId: module.chapterId,
          moduleId: module.id,
          questionId: questions[index].id,
          answer: draft.trim(),
          lang: locale,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || m.question.submitFailed);
      const score = (data as GradeResult).score;
      setScores((s) => [...s, score]);
      setSplits((s) => [...s, Math.round(clock.current.total)]);
      setPhase("result");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : m.question.networkError);
      setPhase("writing");
    } finally {
      busy.current = false;
    }
  };

  const next = () => {
    if (phase !== "result") return;
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setDraft("");
      setPhase("writing");
      return;
    }
    const finished: Run = {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      timed,
      ms: timed ? Math.round(clock.current.total) : 0,
      splits: timed ? splits : [],
      scores,
    };
    setRun(finished);
    setPhase("done");
    // Recorded once per run; the reducer also ignores a run id it has already seen.
    if (recorded.current !== finished.id) {
      recorded.current = finished.id;
      dispatch({ type: "run", module: info, run: finished });
    }
  };

  const crumbs = [
    { label: m.common.home, href: href("/") },
    { label: chapterTitle, href: href(`/chapter/${module.chapterId}`) },
    { label: t(m.common.moduleN, { n: module.position }), href: base },
    { label: r.title },
  ];

  return (
    <Shell nav={nav} aiConfigured={aiConfigured} crumbs={crumbs}>
      <header className="mb-6">
        <p className="mb-2 text-xs font-bold tracking-wider text-accent uppercase">
          {t(r.kicker, { chapter: chapterNumber, n: module.position })}
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-balance">{module.title}</h1>
      </header>

      {!game ? (
        <Skeleton className="h-72 rounded-3xl" />
      ) : phase === "intro" ? (
        renderIntro()
      ) : phase === "done" && run ? (
        renderResults(run)
      ) : (
        renderRunning()
      )}
    </Shell>
  );

  function opponentFor(isTimed: boolean): Rival | null {
    if (challenge) {
      return {
        kind: "friend",
        label: t(r.friendLabel, { name: challenge.nickname }),
        summary: {
          correct: challenge.correct,
          scored: challenge.avg10 === null ? 0 : challenge.total,
          avg: challenge.avg10 === null ? null : challenge.avg10 / 10,
          ms: (challenge.seconds ?? 0) * 1000,
          timed: challenge.seconds !== null,
        },
      };
    }
    const g = game ? (isTimed ? game.runs[key]?.bestTimed : game.runs[key]?.best) ?? null : null;
    return g ? { kind: "ghost", label: r.ghostLabel, summary: summarizeRun(g) } : null;
  }

  function renderIntro() {
    const opponent = opponentFor(timed);
    return (
      <section className="flex flex-col gap-5 rounded-3xl border-2 border-line bg-surface p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <Mascot mood="cheer" size={84} />
          <div>
            <h2 className="font-display text-2xl font-bold">{challenge ? t(r.challengeTitle, { name: challenge.nickname }) : r.introTitle}</h2>
            <p className="text-muted">{t(r.introBody, { n: questions.length })}</p>
          </div>
        </div>

        {badLink && (
          <p role="alert" className="flex items-start gap-2 rounded-2xl border-2 border-warn/40 bg-warn-soft px-4 py-3 text-sm">
            <AlertCircle className="mt-0.5 size-4 flex-none text-warn" aria-hidden /> {r.badLink}
          </p>
        )}
        {!aiConfigured && <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">{r.noAi}</p>}

        {opponent ? (
          <Opponent
            total={questions.length}
            summary={opponent.summary}
            label={opponent.label}
            icon={opponent.kind === "friend" ? <Users className="size-5" aria-hidden /> : <Ghost className="size-5" aria-hidden />}
          />
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Ghost className="size-4" aria-hidden /> {r.noGhost}
          </p>
        )}

        <label className="flex items-center justify-between gap-4 rounded-2xl border-2 border-line px-4 py-3">
          <span>
            <span className="flex items-center gap-2 font-semibold">
              <Timer className="size-4" aria-hidden /> {r.timed}
            </span>
            <span className="block text-[13px] text-muted">{r.timedHelp}</span>
          </span>
          <input
            type="checkbox"
            checked={timed}
            onChange={(e) => setTimed(e.target.checked)}
            className="size-5 flex-none accent-[var(--accent)]"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <Button size="lg" onClick={start}>
            <Flag className="size-5" aria-hidden /> {r.start}
          </Button>
          <ButtonLink href={base} variant="ghost" size="lg">
            {r.backToModule}
          </ButtonLink>
        </div>
      </section>
    );
  }

  function renderRunning() {
    const answered = scores.length;
    const ghostDone = ghostRun ? ghostRun.splits.filter((s) => s <= elapsed).length : null;
    const friendDone =
      timed && challenge?.seconds ? Math.min(questions.length, Math.floor((elapsed / (challenge.seconds * 1000)) * questions.length)) : null;
    const rival = friendDone ?? ghostDone;
    const score = scores[index];

    return (
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3 rounded-3xl border-2 border-line bg-surface p-4">
          <p className="text-sm font-bold" aria-live="polite">
            {t(r.questionOf, { n: index + 1, total: questions.length })}
          </p>
          {timed && (
            <p className="ms-auto flex items-center gap-1.5 font-display text-lg font-bold tabular-nums" aria-hidden>
              <Timer className="size-4" /> {formatTime(elapsed)}
            </p>
          )}
          <div className="grid w-full gap-2 text-xs font-semibold text-muted">
            <span className="flex items-center gap-2">
              <span className="w-16">{r.you}</span>
              <ProgressBar pct={(answered / questions.length) * 100} className="flex-1" label={r.you} />
            </span>
            {rival !== null && (
              <span className="flex items-center gap-2">
                <span className="w-16 truncate">{challenge ? challenge.nickname : r.ghost}</span>
                <ProgressBar pct={(rival / questions.length) * 100} tone="xp" className="flex-1" label={challenge ? challenge.nickname : r.ghost} />
              </span>
            )}
          </div>
        </div>

        <div className="rounded-3xl border-2 border-line bg-surface p-4 shadow-pop sm:p-5">
          <div className="md mb-4 text-[15.5px]" dangerouslySetInnerHTML={{ __html: questions[index].promptHtml }} />
          {phase === "result" ? (
            <div className="animate-rise flex flex-col gap-3">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                {score === null ? (
                  <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs">{m.question.reference}</span>
                ) : score >= GAME.scoring.correctScore ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs text-success">
                    <Check className="size-3.5" strokeWidth={3} aria-hidden /> {m.question.correctMark}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-soft px-2 py-0.5 text-xs text-violet">
                    <Sprout className="size-3.5" aria-hidden /> {m.question.notYetMark}
                  </span>
                )}
                {score !== null && `${t(m.question.scoreAria, { score })} · ${m.question.scoreLabels[score]}`}
              </p>
              <Button size="lg" onClick={next} autoFocus className="self-start">
                {index + 1 < questions.length ? r.next : r.finish}
              </Button>
            </div>
          ) : (
            <>
              <label className="block">
                <span className="sr-only">{m.question.yourAnswer}</span>
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      submit();
                    }
                  }}
                  disabled={phase === "grading"}
                  rows={6}
                  dir="auto"
                  autoFocus
                  placeholder={t(m.question.placeholder, { min: MIN })}
                  className="block min-h-[140px] w-full resize-y rounded-2xl border-2 border-line bg-bg px-3.5 py-3 text-[15px] leading-relaxed placeholder:text-subtle focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none disabled:opacity-70"
                />
              </label>
              {error && (
                <p role="alert" className="mt-3 flex items-center gap-2 rounded-xl border-2 border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm">
                  <AlertCircle className="size-4 flex-none text-danger" aria-hidden /> {error}
                </p>
              )}
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-xs text-subtle tabular-nums">
                  {draft.trim().length < MIN ? `${draft.trim().length}/${MIN}` : t(m.question.chars, { n: draft.trim().length })}
                </span>
                <Button onClick={submit} disabled={draft.trim().length < MIN || phase === "grading"}>
                  {phase === "grading" ? (
                    <>
                      <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                      {m.question.evaluating}
                    </>
                  ) : error ? (
                    <>
                      <RotateCcw className="size-4" aria-hidden /> {m.question.retry}
                    </>
                  ) : (
                    m.question.submit
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      </section>
    );
  }

  function renderResults(run: Run) {
    const mine = summarizeRun(run);
    const opponent = rival;
    const outcome = opponent ? compareRuns(mine, opponent.summary) : null;
    return (
      <section className="flex flex-col gap-5">
        <div className="animate-pop flex flex-col items-center gap-2 rounded-3xl border-2 border-xp/60 bg-xp-soft px-6 py-7 text-center">
          <Mascot mood={outcome === "lose" ? "happy" : "cheer"} size={96} />
          <h2 className="font-display text-3xl font-extrabold">
            {outcome === "win" ? r.win : outcome === "lose" ? r.lose : outcome === "tie" ? r.tie : r.firstRun}
          </h2>
          <p className="text-muted">{outcome === "lose" ? r.loseBody : r.doneBody}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Opponent total={questions.length} summary={mine} label={r.you} icon={<Flag className="size-5" aria-hidden />} />
          {opponent && (
            <Opponent
            total={questions.length}
              summary={opponent.summary}
              label={opponent.label}
              icon={opponent.kind === "friend" ? <Users className="size-5" aria-hidden /> : <Ghost className="size-5" aria-hidden />}
            />
          )}
        </div>

        <ShareChallenge run={run} summary={mine} quiz={key} total={questions.length} raceUrl={`${base}/race`} />

        <div className="flex flex-wrap gap-2">
          <Button size="lg" onClick={() => setPhase("intro")}>
            <RotateCcw className="size-4" aria-hidden /> {r.again}
          </Button>
          <ButtonLink href={base} variant="ghost" size="lg">
            {r.backToModule}
          </ButtonLink>
        </div>
      </section>
    );
  }
}

function Opponent({
  summary,
  label,
  icon,
  total,
}: {
  summary: RunSummary;
  label: string;
  icon: React.ReactNode;
  total: number;
}) {
  const { m, t } = useI18n();
  const r = m.race;
  return (
    <div className="flex items-center gap-3 rounded-2xl border-2 border-line bg-surface-2 px-4 py-3">
      <span className="grid size-10 place-items-center rounded-full bg-violet-soft text-violet">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{label}</p>
        <p className="text-[13px] text-muted tabular-nums">
          {t(r.correctOf, { n: summary.correct, total })}
          {summary.avg !== null && ` · ${t(r.avg, { avg: summary.avg })}`}
          {summary.timed && ` · ${formatTime(summary.ms)}`}
        </p>
      </div>
    </div>
  );
}


function ShareChallenge({
  run,
  summary,
  quiz,
  total,
  raceUrl,
}: {
  run: Run;
  summary: RunSummary;
  quiz: string;
  total: number;
  raceUrl: string;
}) {
  const { m } = useI18n();
  const r = m.race;
  const game = useGame();
  const [nickname, setNickname] = useState(game?.settings.nickname ?? "");
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const clean = sanitizeNickname(nickname);

  const create = async () => {
    if (!clean) return;
    setNickname(clean);
    updateSettings({ nickname: clean });
    const code = encodeChallenge({
      quiz,
      nickname: clean,
      correct: summary.correct,
      total,
      avg10: summary.avg === null ? null : Math.round(summary.avg * 10),
      seconds: run.timed ? Math.max(1, Math.round(run.ms / 1000)) : null,
    });
    const url = `${window.location.origin}${raceUrl}?c=${code}`;
    setLink(url);
    if (!link) dispatch({ type: "challengeSent" });
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-3xl border-2 border-line bg-surface p-5">
      <h3 className="mb-1 flex items-center gap-2 font-display text-lg font-bold">
        <Swords className="size-5 text-coral" aria-hidden /> {r.shareTitle}
      </h3>
      <p className="mb-3 text-[13.5px] text-muted">{r.shareBody}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm font-semibold">
          {m.settings.nickname}
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={GAME.challenge.nicknameMax}
            autoComplete="off"
            dir="auto"
            className="h-11 rounded-xl border-2 border-line bg-bg px-3.5 font-normal focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none"
          />
        </label>
        <Button onClick={create} disabled={!clean} size="lg">
          <Copy className="size-4" aria-hidden /> {r.createLink}
        </Button>
      </div>
      {link && (
        <div className="mt-3">
          <input
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
            aria-label={r.linkLabel}
            dir="ltr"
            className="h-10 w-full rounded-xl border-2 border-line bg-surface-2 px-3 font-mono text-xs"
          />
          <p className="mt-1.5 text-xs text-subtle" role="status">
            {copied ? r.copied : r.copyManually}
          </p>
        </div>
      )}
      <p className="mt-3 text-xs text-subtle">{r.privacy}</p>
    </div>
  );
}
