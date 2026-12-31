import type { BadgeId } from "@/lib/game/config";
import type { Reward } from "@/lib/game/engine";
import { titleIndex } from "@/lib/game/levels";
import { fmt } from "@/lib/i18n";
import type { Messages } from "@/messages";

export function levelTitle(m: Messages, level: number) {
  return m.game.levelTitles[titleIndex(level, m.game.levelTitles.length)];
}

/** One short, encouraging sentence per reward, used for toasts and screen reader announcements. */
export function rewardText(m: Messages, r: Reward): string {
  const t = m.game.rewards;
  switch (r.type) {
    case "correct":
      return fmt(r.revision ? t.revision : t.correct, { xp: r.xp });
    case "combo":
      return fmt(t.combo, { n: r.combo, xp: r.xp });
    case "mistake":
      return fmt(t.mistake, { n: r.combo });
    case "module":
      return fmt(t.module, { xp: r.xp });
    case "perfect":
      return fmt(t.perfect, { xp: r.xp });
    case "dailyGoal":
      return fmt(t.dailyGoal, { xp: r.xp });
    case "quest":
      return fmt(t.quest, { xp: r.xp });
    case "badge":
      return fmt(t.badge, { name: m.game.badges[r.badgeId as BadgeId]?.name ?? r.badgeId });
    case "replay":
      return fmt(t.replay, { xp: r.xp });
    case "level":
      return fmt(t.level, { n: r.level, title: levelTitle(m, r.level) });
  }
}
