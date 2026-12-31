"use client";

import { Lock } from "lucide-react";
import type { BadgeId } from "@/lib/game/config";
import type { BadgeStatus } from "@/lib/game/badges";
import { useI18n } from "../I18nProvider";
import { ProgressBar, cx } from "../ui";

export function BadgeTile({ badge }: { badge: BadgeStatus }) {
  const { m, t, locale } = useI18n();
  const text = m.game.badges[badge.id as BadgeId];
  const earned = badge.earnedAt !== null;
  const date = earned ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(badge.earnedAt!)) : "";
  return (
    <li
      className={cx(
        "flex flex-col items-center gap-1.5 rounded-3xl border-2 p-4 text-center",
        earned ? "border-xp/60 bg-xp-soft" : "border-dashed border-line bg-surface",
      )}
    >
      <span
        className={cx(
          "relative grid size-16 place-items-center rounded-full text-3xl",
          earned ? "animate-pop bg-surface shadow-pop" : "bg-surface-2 grayscale",
        )}
        aria-hidden
      >
        <span className={earned ? "" : "opacity-40"}>{badge.icon}</span>
        {!earned && (
          <span className="absolute -end-1 -bottom-1 grid size-6 place-items-center rounded-full border-2 border-surface bg-surface-3 text-subtle">
            <Lock className="size-3" />
          </span>
        )}
      </span>
      <h3 className="font-display text-[15px] leading-tight font-bold">{text.name}</h3>
      <p className="text-[12.5px] leading-snug text-muted">{text.desc}</p>
      {earned ? (
        <p className="mt-auto text-xs font-semibold text-xp-ink">{t(m.game.badgesPage.earnedOn, { date })}</p>
      ) : (
        <div className="mt-auto w-full">
          <span className="sr-only">{m.game.badgesPage.locked}. </span>
          <ProgressBar pct={badge.pct} label={`${text.name}: ${badge.progress}/${badge.target}`} className="mt-1" />
          <p className="mt-1 text-xs text-subtle tabular-nums">
            {t(m.game.badgesPage.progress, { progress: badge.progress, target: badge.target })}
          </p>
        </div>
      )}
    </li>
  );
}
