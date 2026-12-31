"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Info, X } from "lucide-react";
import { storageStatus, updateSettings, useGame } from "@/lib/game/client";
import type { StorageStatus } from "@/lib/storage/local";
import { useI18n } from "../I18nProvider";
import { cx, iconButton } from "../ui";

export function BetaBadge({ className }: { className?: string }) {
  const { m } = useI18n();
  return (
    <span
      className={cx(
        "inline-flex h-5 items-center rounded-full bg-xp px-2 text-[10.5px] font-bold tracking-wide text-fg uppercase",
        className,
      )}
    >
      {m.beta.badge}
    </span>
  );
}

/** Says where progress lives. Always shown when storage is blocked or full; otherwise dismissible. */
export function BetaNotice() {
  const { m, href } = useI18n();
  const game = useGame();
  const [status, setStatus] = useState<StorageStatus>("ok");
  useEffect(() => setStatus(storageStatus()), [game]);

  if (!game) return null;
  const problem = status !== "ok";
  if (!problem && game.settings.noticeDismissed) return null;

  return (
    <div
      role={problem ? "alert" : "note"}
      className={cx(
        "mx-4 mt-4 flex items-start gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 text-[13.5px] sm:mx-6",
        problem ? "border-warn/40 bg-warn-soft" : "border-xp/50 bg-xp-soft",
      )}
    >
      <Info className={cx("mt-0.5 size-4 flex-none", problem ? "text-warn" : "text-xp-ink")} aria-hidden />
      <p className="flex-1">
        {status === "unavailable" ? m.beta.unavailable : status === "full" ? m.beta.full : m.beta.notice}{" "}
        <Link href={href("/settings")} className="font-semibold underline underline-offset-2">
          {m.beta.settings}
        </Link>
      </p>
      {!problem && (
        <button
          type="button"
          className={cx(iconButton, "-my-1.5 -me-1.5 size-8")}
          onClick={() => updateSettings({ noticeDismissed: true })}
          aria-label={m.beta.dismiss}
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}
