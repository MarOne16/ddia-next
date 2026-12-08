import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChapterView } from "@/components/ChapterView";
import { aiConfigured, getChapter, getNav } from "@/lib/content";

type Params = { params: Promise<{ chapterId: string }> };

export function generateStaticParams() {
  return getNav()
    .filter((c) => c.active)
    .map((c) => ({ chapterId: c.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const chapter = getChapter((await params).chapterId);
  return { title: chapter?.title ?? "Chapter" };
}

export default async function ChapterPage({ params }: Params) {
  const chapter = getChapter((await params).chapterId);
  if (!chapter) notFound();
  return <ChapterView nav={getNav()} aiConfigured={aiConfigured()} chapter={chapter} />;
}
