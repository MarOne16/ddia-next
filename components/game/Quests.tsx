"use client";

import { Check, Target } from "lucide-react";
import { GAME } from "@/lib/game/config";
import { localDay } from "@/lib/game/dates";
import { questLedgerId, questProgress, questsFor } from "@/lib/game/quests";
import { emptyDay, type GameState } from "@/lib/game/state";
import { useI18n } from "../I18nProvider";
import { ProgressBar, cx } from "../ui";

/** Today's three quests, picked from the date, with live progress. */
export function QuestsCard({ game }: { game: GameState }) {
  const { m, t, plural } = useI18n();
  const today = localDay();
  const day = game.days[today] ?? emptyDay();
  const quests = questsFor(today).map((q) => ({
    ...q,
    progress: questProgress(q, day),
    done: questLedgerId(today, q.id) in game.ledger,
  }));
  const allDone = quests.every((q) => q.done);

  return (
    <section aria-labelledby="quests-title" className="rounded-3xl border-2 border-line bg-surface p-4 sm:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="quests-title" className="flex items-center gap-2 font-display text-xl font-bold">
          <Target className="size-5 text-coral" aria-hidden /> {m.game.quests.title}
        </h2>
        <span className="text-xs text-subtle">{allDone ? m.game.quests.allDone : m.game.quests.resets}</span>
      </div>
      <ul className="flex flex-col gap-2">
        {quests.map((q) => {
          const label = plural(m.game.quests.kinds[q.kind], q.target);
          const pct = Math.round((q.progress / q.target) * 100);
          return (
            <li
              key={q.id}
              className={cx(
                "flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5",
                q.done ? "border-success/40 bg-success-soft" : "border-line bg-surface-2",
              )}
            >
              <span
                className={cx(
                  "grid size-8 flex-none place-items-center rounded-full",
                  q.done ? "bg-success text-on-success" : "bg-surface text-subtle",
                )}
                aria-hidden
              >
                {q.done ? <Check className="size-4" strokeWidth={3} /> : <Target className="size-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold">{label}</span>
                <span className="mt-1 flex items-center gap-2">
                  <ProgressBar pct={pct} tone={q.done ? "success" : "accent"} className="flex-1" label={label} />
                  <span className="text-xs text-subtle tabular-nums">
                    {q.done ? m.game.quests.done : `${q.progress}/${q.target}`}
                  </span>
                </span>
              </span>
              <span className="rounded-full bg-xp-soft px-2 py-0.5 text-xs font-bold text-xp-ink">
                {t(m.game.quests.reward, { xp: GAME.xp.quest })}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
