"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Moon, Sun, type LucideProps } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { saveTheme } from "@/lib/storage/local";
import { useI18n } from "./I18nProvider";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/* ── Buttons ───────────────────────────────────────────────── */
type Variant = "primary" | "ghost" | "subtle";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-accent shadow-pop hover:bg-accent-hover active:shadow-none",
  ghost: "border-2 border-line bg-surface text-fg hover:border-line-strong hover:bg-surface-2",
  subtle: "text-subtle hover:bg-surface-2 hover:text-fg",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition",
    "active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    extra,
  );
}

export function Button({
  variant,
  size,
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

/* ── Tag ───────────────────────────────────────────────────── */
export function Tag({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "accent" | "success" | "xp" | "violet";
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-medium tabular-nums",
        tone === "neutral" && "border border-line bg-surface-2 text-muted",
        tone === "accent" && "bg-accent-soft text-accent-ink",
        tone === "success" && "bg-success-soft text-success",
        tone === "xp" && "bg-xp-soft text-xp-ink",
        tone === "violet" && "bg-violet-soft text-violet",
      )}
    >
      {children}
    </span>
  );
}

/* ── Progress ──────────────────────────────────────────────── */
export function ProgressBar({
  pct,
  className,
  label,
  tone = "accent",
}: {
  pct: number;
  className?: string;
  label?: string;
  tone?: "accent" | "xp" | "success";
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cx("h-2 overflow-hidden rounded-full bg-surface-3", className)}
    >
      <div
        className={cx(
          "h-full rounded-full transition-[width] duration-700",
          tone === "accent" && "bg-accent",
          tone === "xp" && "bg-xp",
          tone === "success" && "bg-success",
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function ProgressRing({ pct, done, children }: { pct: number; done?: boolean; children?: ReactNode }) {
  if (done) {
    return (
      <span className="grid size-9 flex-none place-items-center rounded-full bg-success text-on-success">
        <Check className="size-4" strokeWidth={3} />
      </span>
    );
  }
  return (
    <span
      className="relative isolate grid size-9 flex-none place-items-center rounded-full text-[13px] font-semibold text-muted"
      style={{ background: `conic-gradient(var(--accent) ${pct}%, var(--surface-3) 0)` }}
    >
      <span className="absolute inset-[3px] -z-10 rounded-full bg-surface" />
      {children}
    </span>
  );
}

/* ── Direction-aware icons (point "forward" in reading order) ── */
export function ForwardArrow(props: LucideProps) {
  const Icon = useI18n().dir === "rtl" ? ArrowLeft : ArrowRight;
  return <Icon {...props} />;
}

export function BackArrow(props: LucideProps) {
  const Icon = useI18n().dir === "rtl" ? ArrowRight : ArrowLeft;
  return <Icon {...props} />;
}

export function ForwardChevron(props: LucideProps) {
  const Icon = useI18n().dir === "rtl" ? ChevronLeft : ChevronRight;
  return <Icon {...props} />;
}

/** Chevron for <details>: points forward when closed, down when open. Needs `group` on <details>. */
export function DisclosureChevron({ className }: { className?: string }) {
  const rtl = useI18n().dir === "rtl";
  return (
    <ForwardChevron
      className={cx("transition-transform", rtl ? "group-open:-rotate-90" : "group-open:rotate-90", className)}
    />
  );
}

/* ── Theme toggle ──────────────────────────────────────────── */
export function ThemeToggle() {
  const { m } = useI18n();
  const toggle = () => {
    const dark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", dark);
    saveTheme(dark ? "dark" : "light");
  };
  return (
    <button type="button" onClick={toggle} aria-label={m.shell.toggleTheme} className={iconButton}>
      <Moon className="size-[18px] dark:hidden" />
      <Sun className="hidden size-[18px] dark:block" />
    </button>
  );
}

export const iconButton =
  "inline-grid size-9 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-fg";

/* ── Loading, empty and error states ───────────────────────── */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cx("skeleton block rounded-xl", className)} />;
}

/** A friendly block for "nothing here yet" and "something went wrong". */
export function StateCard({
  mascot,
  title,
  children,
  action,
  tone = "neutral",
}: {
  mascot?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: "neutral" | "danger";
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : undefined}
      className={cx(
        "flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-10 text-center",
        tone === "danger" ? "border-danger/40 bg-danger-soft" : "border-line bg-surface",
      )}
    >
      {mascot}
      <h2 className="font-display text-xl font-bold">{title}</h2>
      {children && <div className="max-w-[46ch] text-[15px] text-muted">{children}</div>}
      {action && <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
