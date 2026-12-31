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
  primary: "bg-accent text-on-accent shadow-sm hover:bg-accent-hover",
  ghost: "border border-line bg-surface text-fg hover:border-line-strong hover:bg-surface-2",
  subtle: "text-subtle hover:bg-surface-2 hover:text-fg",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-9 px-4 text-sm",
  lg: "h-11 px-5 text-[15px]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition",
    "active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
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
export function Tag({ tone = "neutral", children }: { tone?: "neutral" | "accent" | "success"; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-medium tabular-nums",
        tone === "neutral" && "border border-line bg-surface-2 text-muted",
        tone === "accent" && "bg-accent-soft text-accent-ink",
        tone === "success" && "bg-success-soft text-success",
      )}
    >
      {children}
    </span>
  );
}

/* ── Progress ──────────────────────────────────────────────── */
export function ProgressBar({ pct, className, label }: { pct: number; className?: string; label?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cx("h-1.5 overflow-hidden rounded-full bg-surface-3", className)}
    >
      <div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function ProgressRing({ pct, done, children }: { pct: number; done?: boolean; children?: ReactNode }) {
  if (done) {
    return (
      <span className="grid size-9 flex-none place-items-center rounded-full bg-success text-white">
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
  "inline-grid size-9 place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-fg";
