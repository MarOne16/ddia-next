"use client";

import { useEffect } from "react";
import { dispatch, runBackfill } from "@/lib/game/client";
import { toModuleInfo } from "@/lib/path";
import { progressStore } from "@/lib/progress";
import type { ChapterNav } from "@/lib/types";
import { useI18n } from "../I18nProvider";

/** Runs once per page load: credits answers saved before gamification existed, and records the language. */
export function GameBoot({ nav }: { nav: ChapterNav[] }) {
  const { locale } = useI18n();
  useEffect(() => {
    const progress = progressStore.load();
    runBackfill(
      Object.entries(progress.answers).map(([key, a]) => ({ key, score: a.score, answeredAt: a.answeredAt })),
      nav.flatMap((c) => c.modules.map(toModuleInfo)),
      progress.days,
    );
    dispatch({ type: "locale", locale });
  }, [nav, locale]);
  return null;
}
