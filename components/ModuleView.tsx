"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { BookOpen, Check, Lock, X } from "lucide-react";
import { answerKey, moduleStats, useProgress } from "@/lib/progress";
import type { ChapterNav, ModuleDetail, SectionStyle } from "@/lib/types";
import { useI18n } from "./I18nProvider";
import { QuestionCard } from "./QuestionCard";
import { Shell } from "./Shell";
import { BackArrow, ButtonLink, ForwardArrow, Tag, cx, iconButton } from "./ui";

const dot: Record<SectionStyle, string> = {
  objective: "bg-accent",
  navigation: "bg-accent",
  scenario: "bg-violet",
  "question-intro": "bg-warn",
  quiz: "bg-warn",
  assessment: "bg-warn",
  reveal: "bg-success",
  takeaway: "bg-success",
  critical: "bg-danger",
  default: "bg-line-strong",
};

const callout: Partial<Record<SectionStyle, string>> = {
  objective: "rounded-2xl bg-accent-soft px-5 py-4",
  takeaway: "rounded-2xl bg-success-soft px-5 py-4",
  critical: "rounded-2xl bg-danger-soft px-5 py-4",
  scenario: "rounded-2xl border border-line bg-surface px-5 py-4",
};

export function ModuleView({
  nav,
  aiConfigured,
  chapterTitle,
  moduleCount,
  module,
  bookAvailable,
}: {
  nav: ChapterNav[];
  aiConfigured: boolean;
  chapterTitle: string;
  moduleCount: number;
  module: ModuleDetail;
  bookAvailable: boolean;
}) {
  const { m, t, plural, href, dir } = useI18n();
  const progress = useProgress();
  const stats = moduleStats(progress, module);
  const [toast, setToast] = useState<{ text: string; tone: "error" | "success" } | null>(null);
  const [bookOpen, setBookOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  const wasComplete = useRef<boolean | null>(null);
  const completionRef = useRef<HTMLDivElement>(null);

  // Celebrate only when the module flips to complete during this visit.
  useEffect(() => {
    if (!progress) return;
    if (wasComplete.current === false && stats.complete) {
      setToast({ text: m.module.completeToast, tone: "success" });
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        confetti({ particleCount: 120, spread: 75, origin: { y: 0.7 }, colors: ["#4f46e5", "#818cf8", "#10b981", "#f59e0b"] });
      }
      setTimeout(() => completionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 500);
    }
    wasComplete.current = stats.complete;
  }, [progress, stats.complete, m]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setLightbox(null);
      setBookOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openImage = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target instanceof HTMLImageElement) setLightbox({ src: target.src, alt: target.alt });
  };

  // Walk the parts in order: everything after the first unanswered question is locked.
  // In dev, nothing is locked so content can be reviewed without answering every question.
  const devUnlocked = process.env.NODE_ENV === "development";
  let gateOpen = true;
  const base = href(`/chapter/${module.chapterId}`);
  const prevHref = module.prevId ? `${base}/module/${module.prevId}` : base;
  const nextHref = module.nextId ? `${base}/module/${module.nextId}` : null;

  return (
    <Shell
      nav={nav}
      aiConfigured={aiConfigured}
      crumbs={[
        { label: m.common.home, href: href("/") },
        { label: chapterTitle, href: base },
        { label: t(m.common.moduleN, { n: module.position }) },
      ]}
      topProgress={stats.pct}
      actions={
        bookAvailable && module.pdfPages ? (
          <button
            type="button"
            onClick={() => setBookOpen(true)}
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium hover:bg-surface-2"
          >
            <BookOpen className="size-4" />
            <span className="max-sm:hidden">{t(m.module.bookPages, { pages: module.pdfPages.label })}</span>
          </button>
        ) : null
      }
      rail={<Toc items={module.toc} title={m.module.onThisPage} />}
    >
      <header className="mb-9">
        <p className="mb-3 text-xs font-semibold tracking-wider text-accent uppercase">
          {t(m.module.moduleOf, { n: module.position, total: moduleCount })}
        </p>
        <h1 className="font-display mb-4 text-3xl font-bold tracking-tight text-balance sm:text-[36px] sm:leading-tight">
          {module.title}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Tag tone="accent">
            {t(m.module.answered, { answered: progress ? stats.answered : "–", total: stats.total })}
          </Tag>
          {module.estimatedMinutes && <Tag>{t(m.common.minutes, { n: module.estimatedMinutes })}</Tag>}
          {stats.avgScore !== null && <Tag tone="success">{t(m.module.avgScore, { score: stats.avgScore })}</Tag>}
        </div>
      </header>

      {!progress ? (
        <div className="space-y-3" aria-busy>
          <div className="skeleton h-4 w-2/3 rounded-full" />
          <div className="skeleton h-4 w-full rounded-full" />
          <div className="skeleton h-4 w-5/6 rounded-full" />
          <div className="skeleton mt-6 h-40 w-full rounded-2xl" />
        </div>
      ) : (
        <article onClick={openImage}>
          {module.sections.map((section) => (
            <section key={section.id} id={section.id} className="mb-10 scroll-mt-20">
              {section.title && (
                <header className="mb-4 flex items-center gap-2.5 pt-2">
                  <span className={cx("size-2 flex-none rounded-full", dot[section.style])} aria-hidden />
                  <h2 className="font-display text-[22px] font-bold tracking-tight">{section.title}</h2>
                </header>
              )}
              {section.parts.map((part, i) => {
                const locked = !gateOpen;
                if (part.type === "markdown") {
                  return (
                    <div key={i} className={cx("relative", callout[section.style], i > 0 && "mt-4")}>
                      <div
                        className={cx("md", locked && "locked-fade")}
                        dangerouslySetInnerHTML={{ __html: part.html }}
                        aria-hidden={locked || undefined}
                      />
                      {locked && (
                        <div className="absolute inset-0 grid place-items-center">
                          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-[13px] font-medium text-muted shadow-md">
                            <Lock className="size-3.5" /> {m.module.unlock}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                }
                const saved = progress.answers[answerKey(module.chapterId, module.id, part.id)];
                if (!saved && gateOpen && !devUnlocked) gateOpen = false;
                return (
                  <QuestionCard
                    key={part.id}
                    chapterId={module.chapterId}
                    moduleId={module.id}
                    id={part.id}
                    number={part.number}
                    promptHtml={part.promptHtml}
                    kicker={section.style === "quiz" || section.style === "assessment" ? m.module.checkpoint : m.module.yourTurn}
                    saved={saved}
                    locked={locked}
                    onError={(text) => setToast({ text, tone: "error" })}
                  />
                );
              })}
            </section>
          ))}

          {stats.complete && (
            <div
              ref={completionRef}
              className="animate-rise mt-12 mb-6 rounded-2xl border border-line bg-surface px-6 py-8 text-center"
            >
              <span className="mb-3.5 inline-grid size-12 place-items-center rounded-full bg-success text-on-success">
                <Check className="size-6" strokeWidth={3} />
              </span>
              <h2 className="mb-1.5 text-[22px] font-semibold">{m.module.completeTitle}</h2>
              <p className="mb-5 text-muted">
                {plural(m.module.completeBody, stats.total)}
                {stats.avgScore !== null && ` ${t(m.module.completeAvg, { score: stats.avgScore })}`}
              </p>
              <ButtonLink href={nextHref ?? base} size="lg">
                {nextHref ? m.module.continueNext : m.module.backToChapter} <ForwardArrow className="size-4" />
              </ButtonLink>
            </div>
          )}
        </article>
      )}

      <nav aria-label={m.module.navLabel} className="mt-8 grid grid-cols-2 gap-3">
        <Link
          href={prevHref}
          className="flex flex-col gap-0.5 rounded-2xl border border-line bg-surface px-4 py-3.5 transition hover:border-accent"
        >
          <small className="text-xs text-subtle">{m.module.previous}</small>
          <span className="flex items-center gap-1.5 font-semibold">
            <BackArrow className="size-4" />{" "}
            {module.prevId ? t(m.common.moduleN, { n: module.position - 1 }) : m.module.overview}
          </span>
        </Link>
        {nextHref && (
          <Link
            href={nextHref}
            className={cx(
              "col-start-2 flex flex-col items-end gap-0.5 rounded-2xl border px-4 py-3.5 transition",
              stats.complete ? "border-accent bg-accent-soft hover:bg-accent-soft/70" : "border-line bg-surface hover:border-line-strong",
            )}
          >
            <small className="text-xs text-subtle">{stats.complete ? m.module.next : m.module.nextSkip}</small>
            <span className="flex items-center gap-1.5 font-semibold">
              {t(m.common.moduleN, { n: module.position + 1 })} <ForwardArrow className="size-4" />
            </span>
          </Link>
        )}
      </nav>

      {/* Book pages panel */}
      {bookAvailable && module.pdfPages && (
        <>
          <div
            className={cx("fixed inset-0 z-50 bg-black/40 transition-opacity", bookOpen ? "opacity-100" : "pointer-events-none opacity-0")}
            onClick={() => setBookOpen(false)}
            aria-hidden
          />
          <div
            role="dialog"
            aria-label={m.module.bookReference}
            aria-hidden={!bookOpen}
            className={cx(
              "fixed inset-y-0 end-0 z-50 flex w-[min(720px,100vw)] flex-col border-s border-line bg-surface shadow-2xl transition-transform duration-300",
              bookOpen ? "translate-x-0" : cx("invisible", dir === "rtl" ? "-translate-x-full" : "translate-x-full"),
            )}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div>
                <h3 className="text-[15px] font-semibold">{m.module.bookReference}</h3>
                <span className="text-[12.5px] text-subtle">{t(m.module.pages, { pages: module.pdfPages.label })}</span>
              </div>
              <button type="button" className={iconButton} onClick={() => setBookOpen(false)} aria-label={m.module.close}>
                <X className="size-[18px]" />
              </button>
            </div>
            {bookOpen && (
              <iframe
                src={`/api/book/${module.chapterId}/${module.id}#zoom=page-fit`}
                title={t(m.module.pages, { pages: module.pdfPages.label })}
                className="w-full flex-1 bg-surface-2"
              />
            )}
          </div>
        </>
      )}

      {/* Image viewer */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-black/85 p-6 backdrop-blur-sm"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-label={lightbox.alt || m.module.image}
        >
          <button
            type="button"
            className="absolute top-4 end-4 inline-grid size-9 place-items-center rounded-lg text-white hover:bg-white/10"
            aria-label={m.module.closeImage}
          >
            <X className="size-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox.src} alt={lightbox.alt} className="max-h-[calc(100vh-140px)] max-w-full rounded-xl shadow-2xl" />
          {lightbox.alt && <p className="text-sm text-zinc-300">{lightbox.alt}</p>}
        </div>
      )}

      {/* Toast */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex justify-center px-4" aria-live="polite">
        {toast && (
          <div
            role={toast.tone === "error" ? "alert" : "status"}
            className="animate-rise pointer-events-auto flex items-center gap-2.5 rounded-xl bg-fg px-4 py-2.5 text-sm font-medium text-bg shadow-2xl"
          >
            <span className={cx("size-2 rounded-full", toast.tone === "error" ? "bg-danger" : "bg-success")} />
            {toast.text}
          </div>
        )}
      </div>
    </Shell>
  );
}

function Toc({ items, title }: { items: ModuleDetail["toc"]; title: string }) {
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -60% 0px" },
    );
    // Sections render after progress loads, so look them up on the next frame.
    const raf = requestAnimationFrame(() =>
      items.forEach((i) => {
        const el = document.getElementById(i.id);
        if (el) observer.observe(el);
      }),
    );
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [items]);

  if (!items.length) return null;
  return (
    <div className="sticky top-[88px]">
      <p className="mb-2.5 text-xs font-semibold tracking-wider text-subtle uppercase">{title}</p>
      <ul className="border-s border-line">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className={cx(
                "-ms-px block border-s-2 py-1.5 ps-3.5 text-[13px] leading-snug transition",
                active === item.id ? "border-accent font-medium text-accent" : "border-transparent text-muted hover:text-fg",
              )}
            >
              {item.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
