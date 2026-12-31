"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Award, Check, Home, Info, Languages, Menu, Settings, Trophy, X } from "lucide-react";
import { LOCALES, LOCALE_COOKIE, LOCALE_NAMES, hasLocale, switchLocalePath } from "@/lib/i18n";
import { useGame } from "@/lib/game/client";
import { levelInfo } from "@/lib/game/levels";
import { localDay } from "@/lib/game/dates";
import { streakInfo } from "@/lib/game/streak";
import { moduleStats, overallStats, useProgress } from "@/lib/progress";
import type { ChapterNav } from "@/lib/types";
import { BetaBadge, BetaNotice } from "./game/Beta";
import { GameBoot } from "./game/GameBoot";
import { Mascot } from "./game/Mascot";
import { RewardLayer } from "./game/RewardLayer";
import { levelTitle } from "./game/rewardText";
import { HeaderStats } from "./game/Stats";
import { HelpButton } from "./HelpDialog";
import { useI18n } from "./I18nProvider";
import { DisclosureChevron, ForwardChevron, ProgressBar, ThemeToggle, cx, iconButton } from "./ui";

export type Crumb = { label: string; href?: string };

export function Shell({
  nav,
  aiConfigured,
  crumbs,
  actions,
  topProgress,
  wide,
  rail,
  children,
}: {
  nav: ChapterNav[];
  aiConfigured: boolean;
  crumbs: Crumb[];
  actions?: ReactNode;
  topProgress?: number;
  wide?: boolean;
  rail?: ReactNode;
  children: ReactNode;
}) {
  const { m } = useI18n();
  const game = useGame();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[284px_minmax(0,1fr)]">
      <a
        href="#main"
        className="fixed start-3 top-3 z-[90] -translate-y-20 rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent shadow-pop transition focus:translate-y-0"
      >
        {m.shell.skipToContent}
      </a>
      <GameBoot nav={nav} />
      <RewardLayer />
      <Sidebar nav={nav} open={open} onClose={() => setOpen(false)} />

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-bg/80 px-4 backdrop-blur-md sm:px-6">
          <button
            type="button"
            className={cx(iconButton, "-ms-2 lg:hidden")}
            onClick={() => setOpen(true)}
            aria-label={m.shell.openNav}
            aria-expanded={open}
          >
            <Menu className="size-[18px]" />
          </button>
          <nav aria-label={m.shell.breadcrumb} className="flex min-w-0 flex-1 items-center gap-1.5 text-[13.5px] text-subtle">
            {crumbs.map((c, i) => (
              <span key={i} className={cx("flex min-w-0 items-center gap-1.5", i < crumbs.length - 1 && "max-sm:hidden", i < crumbs.length - 2 && "max-md:hidden")}>
                {i > 0 && <ForwardChevron className="size-3.5 flex-none text-line-strong max-sm:hidden" aria-hidden />}
                {c.href ? (
                  <Link href={c.href} className="truncate text-muted hover:text-fg">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="truncate font-medium text-fg">
                    {c.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <HeaderStats game={game} />
            {actions}
            <HelpButton />
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
          {topProgress !== undefined && (
            <div className="absolute inset-x-0 -bottom-px h-0.5" aria-hidden>
              <div className="h-full bg-accent transition-[width] duration-700" style={{ width: `${topProgress}%` }} />
            </div>
          )}
        </header>

        <BetaNotice />

        {!aiConfigured && (
          <div className="mx-4 mt-4 flex items-start gap-2.5 rounded-xl border border-warn/30 bg-warn-soft px-3.5 py-2.5 text-[13.5px] sm:mx-6">
            <Info className="mt-0.5 size-4 flex-none text-warn" />
            <span>
              <strong className="font-semibold">{m.shell.aiOffTitle}</strong> {m.shell.aiOffBefore}{" "}
              <code className="font-mono text-[12.5px]" dir="ltr">
                .env.local
              </code>{" "}
              {m.shell.aiOffAfter}
            </span>
          </div>
        )}

        <div
          className={cx(
            "mx-auto grid w-full gap-14 px-4 pt-8 pb-24 sm:px-8 sm:pt-10",
            wide ? "max-w-[944px]" : "max-w-[1060px] xl:grid-cols-[minmax(0,720px)_220px]",
          )}
        >
          <main id="main" tabIndex={-1} className={cx("min-w-0 focus:outline-none", !wide && "mx-auto w-full max-w-[720px] xl:mx-0")}>
            {children}
          </main>
          {rail && <aside className="hidden xl:block">{rail}</aside>}
        </div>
      </div>
    </div>
  );
}

function LanguageSwitcher() {
  const { m, locale } = useI18n();
  const router = useRouter();
  const pathname = usePathname();

  const onChange = (next: string) => {
    if (!hasLocale(next) || next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    router.push(switchLocalePath(pathname, next) + window.location.hash);
  };

  return (
    <label className="relative inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-muted transition hover:bg-surface-2 hover:text-fg">
      <Languages className="size-[18px]" aria-hidden />
      <span className="max-sm:hidden">{LOCALE_NAMES[locale]}</span>
      <select
        value={locale}
        onChange={(e) => onChange(e.target.value)}
        aria-label={m.shell.language}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {LOCALES.map((l) => (
          <option key={l} value={l} lang={l}>
            {LOCALE_NAMES[l]}
          </option>
        ))}
      </select>
    </label>
  );
}

function Sidebar({ nav, open, onClose }: { nav: ChapterNav[]; open: boolean; onClose: () => void }) {
  const { m, t, plural, href, dir } = useI18n();
  const progress = useProgress();
  const game = useGame();
  const pathname = usePathname();
  const overall = overallStats(progress, nav);
  const days = game ? streakInfo(game.activeDays, localDay()).current : 0;
  const level = levelInfo(game?.xp ?? 0);

  return (
    <>
      <div
        className={cx(
          "fixed inset-0 z-40 bg-black/40 transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={cx(
          "fixed inset-y-0 start-0 z-50 flex w-[min(284px,86vw)] flex-col gap-5 overflow-y-auto border-e border-line bg-surface px-3 pt-4 pb-6 transition-transform duration-300",
          "lg:sticky lg:top-0 lg:z-0 lg:h-screen lg:w-auto lg:translate-x-0",
          open ? "translate-x-0 shadow-2xl" : dir === "rtl" ? "translate-x-full" : "-translate-x-full",
        )}
        aria-label={m.shell.courseNav}
      >
        <div className="flex items-center justify-between">
          <Link href={href("/")} className="flex items-center gap-2.5 rounded-lg px-2 py-1">
            <Mascot size={38} className="-my-1" />
            <span className="leading-tight">
              <strong className="flex items-center gap-1.5 font-display text-[15px] font-bold">
                {m.shell.brand} <BetaBadge />
              </strong>
              <small className="text-xs text-subtle">{m.shell.tagline}</small>
            </span>
          </Link>
          <button type="button" className={cx(iconButton, "lg:hidden")} onClick={onClose} aria-label={m.shell.closeNav}>
            <X className="size-[18px]" />
          </button>
        </div>

        <div className="rounded-2xl border-2 border-line bg-surface-2 p-3">
          {game && progress ? (
            <>
              <div className="mb-2 flex items-center gap-2.5">
                <span className="grid size-9 flex-none place-items-center rounded-xl bg-xp font-display font-extrabold text-fg">
                  {level.level}
                </span>
                <span className="min-w-0 leading-tight">
                  <strong className="block truncate text-[13.5px] font-semibold">{levelTitle(m, level.level)}</strong>
                  <small className="text-xs text-subtle tabular-nums">{t(m.game.xp, { n: game.xp })}</small>
                </span>
              </div>
              <ProgressBar pct={level.pct} tone="xp" label={t(m.game.xpToNext, { n: level.span - level.into, level: level.level + 1 })} />
              <div className="mt-2.5 flex justify-between text-xs text-subtle">
                <span>
                  <strong className="font-semibold text-fg">{overall.pct}%</strong> {m.shell.courseProgress.toLowerCase()}
                </span>
                <span>{plural(m.game.streakDays, days)}</span>
              </div>
            </>
          ) : (
            <div className="space-y-2.5" aria-hidden>
              <div className="skeleton h-9 rounded-xl" />
              <div className="skeleton h-2 rounded-full" />
              <div className="skeleton h-3 w-2/3 rounded-full" />
            </div>
          )}
        </div>

        <nav aria-label={m.shell.mainNav} className="flex flex-col gap-0.5">
          {[
            { to: "/", label: m.shell.navHome, Icon: Home },
            { to: "/compete", label: m.shell.navCompete, Icon: Trophy },
            { to: "/badges", label: m.shell.navBadges, Icon: Award },
            { to: "/settings", label: m.shell.navSettings, Icon: Settings },
          ].map(({ to, label, Icon }) => (
            <Link
              key={to}
              href={href(to)}
              aria-current={pathname === href(to) ? "page" : undefined}
              className={cx(
                "flex items-center gap-2.5 rounded-xl px-2 py-2 text-[13.5px] font-semibold transition",
                pathname === href(to) ? "bg-accent-soft text-accent-ink" : "text-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </Link>
          ))}
        </nav>

        <nav aria-label={m.shell.courseNav} className="flex flex-col gap-0.5">
          {nav.map((chapter) =>
            chapter.active ? (
              <details
                key={chapter.id}
                open={pathname.includes(chapter.id) || pathname === href("/")}
                className="group"
              >
                <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-lg p-2 text-[13.5px] font-semibold hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                  <span className="grid size-[22px] flex-none place-items-center rounded-md bg-accent-soft text-[11px] text-accent-ink">
                    {chapter.number}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{chapter.title}</span>
                  <DisclosureChevron className="size-3.5 text-subtle" />
                </summary>
                <Link
                  href={href(`/chapter/${chapter.id}`)}
                  className={cx(
                    "mt-0.5 ms-8 block rounded-lg px-2 py-1.5 text-[13px] hover:bg-surface-2 hover:text-fg",
                    pathname === href(`/chapter/${chapter.id}`) ? "font-medium text-fg" : "text-muted",
                  )}
                >
                  {m.shell.chapterOverview}
                </Link>
                <ol className="mb-2 ms-5 border-s border-line ps-3">
                  {chapter.modules.map((mod) => {
                    const target = href(`/chapter/${chapter.id}/module/${mod.id}`);
                    const current = pathname === target;
                    const s = moduleStats(progress, mod);
                    return (
                      <li key={mod.id}>
                        <Link
                          href={target}
                          aria-current={current ? "page" : undefined}
                          className={cx(
                            "flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] leading-snug transition",
                            current ? "bg-accent-soft font-medium text-accent-ink" : "text-muted hover:bg-surface-2 hover:text-fg",
                          )}
                        >
                          <span
                            className={cx(
                              "grid size-[18px] flex-none place-items-center rounded-full border-[1.5px] text-[10px] font-semibold",
                              s.complete
                                ? "border-success bg-success text-on-success"
                                : current
                                  ? "border-accent text-accent-ink"
                                  : "border-line-strong text-subtle",
                            )}
                          >
                            {s.complete ? <Check className="size-2.5" strokeWidth={4} /> : mod.position}
                          </span>
                          <span className="min-w-0 flex-1">{mod.title}</span>
                          {!s.complete && s.answered > 0 && (
                            <span className="text-[11px] text-subtle tabular-nums">
                              {s.answered}/{s.total}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </details>
            ) : (
              <div key={chapter.id} className="flex items-center gap-2.5 p-2 text-[13.5px] text-subtle">
                <span className="grid size-[22px] flex-none place-items-center rounded-md bg-surface-3 text-[11px] font-semibold">
                  {chapter.number}
                </span>
                <span className="min-w-0 flex-1 truncate">{chapter.title}</span>
                <span className="text-[11px]">{m.shell.soon}</span>
              </div>
            ),
          )}
        </nav>
      </aside>
    </>
  );
}
