import type { BadgeId, QuestKind } from "@/lib/game/config";
import type { Locale, PluralForms } from "@/lib/i18n";
import ar from "./ar";
import en, { type Messages } from "./en";
import fr from "./fr";

export type { Messages };

// Compile-time guarantees: every badge and every quest kind has text.
type BadgeText = { name: string; desc: string };
const _badges: Record<BadgeId, BadgeText> = en.game.badges;
const _quests: Record<QuestKind, PluralForms> = en.game.quests.kinds;
void _badges;
void _quests;

export const messages: Record<Locale, Messages> = { en, fr, ar };
