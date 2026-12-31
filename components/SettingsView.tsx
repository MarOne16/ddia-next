"use client";

import { useId, useState } from "react";
import { AlertTriangle, Volume2, VolumeX } from "lucide-react";
import { GAME } from "@/lib/game/config";
import { sanitizeNickname } from "@/lib/game/challenge";
import { resetGame, updateSettings, useGame } from "@/lib/game/client";
import { playSound } from "@/lib/game/sound";
import { resetProgress } from "@/lib/progress";
import type { ChapterNav } from "@/lib/types";
import { Mascot } from "./game/Mascot";
import { useI18n } from "./I18nProvider";
import { Shell } from "./Shell";
import { Button, Skeleton, cx } from "./ui";

export function SettingsView({ nav, aiConfigured }: { nav: ChapterNav[]; aiConfigured: boolean }) {
  const { m, t, href } = useI18n();
  const s = m.settings;
  const game = useGame();
  const nicknameId = useId();
  const [confirming, setConfirming] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const reset = () => {
    resetProgress();
    resetGame();
    setConfirming(false);
    setStatus(s.resetDone);
  };

  return (
    <Shell nav={nav} aiConfigured={aiConfigured} crumbs={[{ label: m.common.home, href: href("/") }, { label: s.title }]} wide>
      <header className="mb-8 flex items-center gap-4">
        <Mascot mood="happy" size={72} />
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">{s.title}</h1>
          <p className="text-muted">{s.intro}</p>
        </div>
      </header>

      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>
      {status && (
        <p className="animate-rise mb-6 rounded-2xl border-2 border-success/40 bg-success-soft px-4 py-3 text-sm font-semibold">
          {status}
        </p>
      )}

      <section className="mb-8 rounded-3xl border-2 border-line bg-surface p-5" aria-labelledby="prefs">
        <h2 id="prefs" className="mb-4 font-display text-xl font-bold">
          {s.preferences}
        </h2>
        {!game ? (
          <div className="space-y-4">
            <Skeleton className="h-12" />
            <Skeleton className="h-20" />
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p id="sound-label" className="flex items-center gap-2 font-semibold">
                  {game.settings.sound ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
                  {s.sound}
                </p>
                <p className="text-[13.5px] text-muted">{s.soundHelp}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={game.settings.sound}
                aria-labelledby="sound-label"
                onClick={() => {
                  const next = !game.settings.sound;
                  updateSettings({ sound: next });
                  if (next) playSound("correct");
                }}
                className={cx(
                  "relative h-8 w-14 flex-none rounded-full border-2 transition",
                  game.settings.sound ? "border-accent bg-accent" : "border-line-strong bg-surface-3",
                )}
              >
                <span
                  className={cx(
                    "absolute top-0.5 size-6 rounded-full bg-surface shadow transition-all",
                    game.settings.sound ? "start-[1.6rem]" : "start-0.5",
                  )}
                />
              </button>
            </div>

            <div>
              <label htmlFor={nicknameId} className="font-semibold">
                {s.nickname}
              </label>
              <p id={`${nicknameId}-help`} className="mb-2 text-[13.5px] text-muted">
                {t(s.nicknameHelp, { max: GAME.challenge.nicknameMax })}
              </p>
              <input
                id={nicknameId}
                aria-describedby={`${nicknameId}-help`}
                defaultValue={game.settings.nickname}
                maxLength={GAME.challenge.nicknameMax}
                autoComplete="off"
                dir="auto"
                onChange={(e) => {
                  const clean = sanitizeNickname(e.target.value);
                  updateSettings({ nickname: clean });
                }}
                onBlur={(e) => (e.target.value = sanitizeNickname(e.target.value))}
                className="h-11 w-full max-w-sm rounded-xl border-2 border-line bg-bg px-3.5 text-[15px] focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none"
              />
            </div>
          </div>
        )}
      </section>

      <section className="mb-8 rounded-3xl border-2 border-line bg-surface p-5" aria-labelledby="data">
        <h2 id="data" className="mb-4 font-display text-xl font-bold">
          {s.data}
        </h2>
        <div className="rounded-2xl border-2 border-danger/30 bg-danger-soft p-4">
          <p className="font-semibold">{s.reset}</p>
          <p className="mb-3 text-[13.5px] text-muted">{s.resetHelp}</p>
          {confirming ? (
            <div role="alertdialog" aria-labelledby="reset-q" className="flex flex-col gap-3">
              <p id="reset-q" className="flex items-start gap-2 text-sm font-semibold">
                <AlertTriangle className="mt-0.5 size-4 flex-none text-danger" aria-hidden /> {s.resetConfirm}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={reset} className="bg-danger text-bg hover:bg-danger/90" autoFocus>
                  {s.resetYes}
                </Button>
                <Button variant="ghost" onClick={() => setConfirming(false)}>
                  {s.cancel}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" onClick={() => (setConfirming(true), setStatus(null))}>
              {s.reset}
            </Button>
          )}
        </div>
      </section>
    </Shell>
  );
}
