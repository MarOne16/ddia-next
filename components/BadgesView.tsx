"use client";

import { badgeStatuses } from "@/lib/game/badges";
import { useGame } from "@/lib/game/client";
import type { BadgeCategory } from "@/lib/game/config";
import type { ChapterNav } from "@/lib/types";
import { BadgeTile } from "./game/BadgeTile";
import { Mascot } from "./game/Mascot";
import { useI18n } from "./I18nProvider";
import { Shell } from "./Shell";
import { ProgressBar, Skeleton } from "./ui";

const CATEGORIES: BadgeCategory[] = ["consistency", "mastery", "speed", "exploration"];

export function BadgesView({ nav, aiConfigured }: { nav: ChapterNav[]; aiConfigured: boolean }) {
  const { m, t, href } = useI18n();
  const p = m.game.badgesPage;
  const game = useGame();
  const badges = game ? badgeStatuses(game) : [];
  const earned = badges.filter((b) => b.earnedAt).length;

  return (
    <Shell nav={nav} aiConfigured={aiConfigured} crumbs={[{ label: m.common.home, href: href("/") }, { label: p.title }]} wide>
      <header className="mb-8 flex flex-wrap items-center gap-4">
        <Mascot mood={earned > 0 ? "proud" : "happy"} size={80} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-extrabold tracking-tight">{p.title}</h1>
          <p className="text-muted">{p.intro}</p>
          {game ? (
            <div className="mt-2 flex max-w-sm items-center gap-3">
              <ProgressBar pct={Math.round((earned / badges.length) * 100)} tone="xp" className="flex-1" label={t(p.earned, { n: earned, total: badges.length })} />
              <span className="text-sm font-semibold tabular-nums">{t(p.earned, { n: earned, total: badges.length })}</span>
            </div>
          ) : (
            <Skeleton className="mt-2 h-4 w-60" />
          )}
        </div>
      </header>

      {CATEGORIES.map((cat) => (
        <section key={cat} className="mb-10" aria-labelledby={`cat-${cat}`}>
          <h2 id={`cat-${cat}`} className="mb-3 font-display text-xl font-bold">
            {m.game.badgeCategories[cat]}
          </h2>
          {game ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {badges.filter((b) => b.category === cat).map((b) => (
                <BadgeTile key={b.id} badge={b} />
              ))}
            </ul>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-52 rounded-3xl" />
              ))}
            </div>
          )}
        </section>
      ))}
    </Shell>
  );
}
