import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChapterView } from "@/components/ChapterView";
import { aiConfigured, getChapter, getNav } from "@/lib/content";
import { DEFAULT_LOCALE, hasLocale } from "@/lib/i18n";

type Props = PageProps<"/[lang]/chapter/[chapterId]">;

export function generateStaticParams() {
  return getNav(DEFAULT_LOCALE)
    .filter((c) => c.active)
    .map((c) => ({ chapterId: c.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, chapterId } = await params;
  return { title: (hasLocale(lang) && getChapter(lang, chapterId)?.title) || "Chapter" };
}

export default async function ChapterPage({ params }: Props) {
  const { lang, chapterId } = await params;
  if (!hasLocale(lang)) notFound();
  const chapter = getChapter(lang, chapterId);
  if (!chapter) notFound();
  return <ChapterView nav={getNav(lang)} aiConfigured={aiConfigured()} chapter={chapter} />;
}
