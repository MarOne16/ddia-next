import type { Locale } from "@/lib/i18n";
import ar from "./ar";
import en, { type Messages } from "./en";
import fr from "./fr";

export type { Messages };

export const messages: Record<Locale, Messages> = { en, fr, ar };
