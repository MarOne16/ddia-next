import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RaceView } from "@/components/RaceView";
import { aiConfigured, allModuleParams, getChapter, getModule, getNav } from "@/lib/content";
import { hasLocale } from "@/lib/i18n";
import { messages } from "@/messages";

type Props = PageProps<"/[lang]/chapter/[chapterId]/module/[moduleId]/race">;

export function generateStaticParams() {
  return allModuleParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, chapterId, moduleId } = await params;
  const locale = hasLocale(lang) ? lang : "en";
  const title = getModule(locale, chapterId, moduleId)?.title;
  return { title: `${messages[locale].race.title}${title ? ` · ${title}` : ""}` };
}

/** A practice run of a module's checkpoint quiz. Only the prompts are sent; answers are graded by /api/grade. */
export default async function RacePage({ params }: Props) {
  const { lang, chapterId, moduleId } = await params;
  if (!hasLocale(lang)) notFound();
  const chapter = getChapter(lang, chapterId);
  const module = getModule(lang, chapterId, moduleId);
  if (!chapter || !module || module.quizIds.length === 0) notFound();

  const questions = module.sections
    .flatMap((s) => s.parts)
    .flatMap((p) => (p.type === "question" && module.quizIds.includes(p.id) ? [{ id: p.id, promptHtml: p.promptHtml }] : []));

  const { sections: _s, toc: _t, ...summary } = module;
  return (
    <RaceView
      nav={getNav(lang)}
      aiConfigured={aiConfigured()}
      chapterTitle={chapter.title}
      chapterNumber={chapter.number}
      module={summary}
      questions={questions}
    />
  );
}
