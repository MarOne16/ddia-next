/* Locale config shared by the server, the client and the proxy. */

export const LOCALES = ["en", "fr", "ar"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "NEXT_LOCALE";

export const LOCALE_NAMES: Record<Locale, string> = { en: "English", fr: "Français", ar: "العربية" };

export const hasLocale = (value: string | undefined): value is Locale =>
  !!value && (LOCALES as readonly string[]).includes(value);

export const dirOf = (locale: Locale): "ltr" | "rtl" => (locale === "ar" ? "rtl" : "ltr");

/** Prefix an app path ("/chapter/x") with the locale ("/fr/chapter/x"). */
export const localePath = (locale: Locale, path: string) => `/${locale}${path === "/" ? "" : path}`;

/** Swap the locale segment of a pathname, e.g. "/en/chapter/x" -> "/ar/chapter/x". */
export function switchLocalePath(pathname: string, locale: Locale) {
  const [, first, ...rest] = pathname.split("/");
  const tail = hasLocale(first) ? rest : [first, ...rest].filter(Boolean);
  return `/${[locale, ...tail].join("/")}`.replace(/\/$/, "");
}

/** Replace {name} placeholders. */
export function fmt(template: string, vars: Record<string, string | number> = {}) {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
export const plural = (forms: PluralForms) => forms;

/** Pick the right plural form for n and fill {n}. */
export function pluralize(locale: Locale, forms: PluralForms, n: number) {
  const rule = new Intl.PluralRules(locale).select(n);
  return fmt(forms[rule] ?? forms.other, { n });
}
