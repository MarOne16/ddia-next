import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Baloo_Bhaijaan_2, Bricolage_Grotesque, Inter, JetBrains_Mono, Tajawal } from "next/font/google";
import { I18nProvider } from "@/components/I18nProvider";
import { LOCALES, dirOf, hasLocale } from "@/lib/i18n";
import { messages } from "@/messages";
import "../globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
// Arabic pages use Tajawal as their main font (see globals.css).
const arabic = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700", "800"],
  variable: "--font-arabic",
  preload: false,
});
// Display faces for headings: a playful grotesque for Latin scripts, a rounded face for Arabic.
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display-face" });
const arabicDisplay = Baloo_Bhaijaan_2({ subsets: ["arabic"], variable: "--font-arabic-display", preload: false });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-face" });

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const m = messages[hasLocale(lang) ? lang : "en"].meta;
  return {
    title: { default: m.title, template: `%s · ${m.title}` },
    description: m.description,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])) },
  };
}

// Runs before paint so the page never flashes the wrong theme.
const themeScript = `(function(){try{var t=localStorage.getItem('ddia-theme');var d=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d)}catch(e){}})()`;

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  return (
    <html
      lang={lang}
      dir={dirOf(lang)}
      suppressHydrationWarning
      className={`${inter.variable} ${arabic.variable} ${display.variable} ${arabicDisplay.variable} ${mono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans text-[15px] leading-relaxed">
        <I18nProvider locale={lang} messages={messages[lang]}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
