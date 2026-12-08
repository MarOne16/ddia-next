"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { dirOf, fmt, localePath, pluralize, type Locale, type PluralForms } from "@/lib/i18n";
import type { Messages } from "@/messages";

type I18n = {
  locale: Locale;
  dir: "ltr" | "rtl";
  m: Messages;
  t: typeof fmt;
  plural: (forms: PluralForms, n: number) => string;
  href: (path: string) => string;
};

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  const value = useMemo<I18n>(
    () => ({
      locale,
      dir: dirOf(locale),
      m: messages,
      t: fmt,
      plural: (forms, n) => pluralize(locale, forms, n),
      href: (path) => localePath(locale, path),
    }),
    [locale, messages],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
