"use client";

import { useEffect } from "react";
import { Mascot } from "@/components/game/Mascot";
import { useI18n } from "@/components/I18nProvider";
import { Button, ButtonLink, StateCard } from "@/components/ui";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const { m, href } = useI18n();
  useEffect(() => console.error(error), [error]);
  return (
    <main id="main" className="mx-auto grid min-h-screen max-w-xl place-items-center px-4">
      <StateCard
        tone="danger"
        mascot={<Mascot mood="oops" size={104} />}
        title={m.states.errorTitle}
        action={
          <>
            <Button onClick={() => retry()}>{m.states.retry}</Button>
            <ButtonLink href={href("/")} variant="ghost">
              {m.states.home}
            </ButtonLink>
          </>
        }
      >
        {m.states.errorBody}
      </StateCard>
    </main>
  );
}
