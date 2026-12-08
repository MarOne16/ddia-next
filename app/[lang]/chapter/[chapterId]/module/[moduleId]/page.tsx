import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModuleView } from "@/components/ModuleView";
import { aiConfigured, allModuleParams, bookPdfPath, getChapter, getModule, getNav } from "@/lib/content";
import { hasLocale } from "@/lib/i18n";

type Props = PageProps<"/[lang]/chapter/[chapterId]/module/[moduleId]">;

export function generateStaticParams() {
  return allModuleParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, chapterId, moduleId } = await params;
  return { title: (hasLocale(lang) && getModule(lang, chapterId, moduleId)?.title) || "Module" };
}

export default async function ModulePage({ params }: Props) {
  const { lang, chapterId, moduleId } = await params;
  if (!hasLocale(lang)) notFound();
  const chapter = getChapter(lang, chapterId);
  const module = getModule(lang, chapterId, moduleId);
  if (!chapter || !module) notFound();

  return (
    <ModuleView
      nav={getNav(lang)}
      aiConfigured={aiConfigured()}
      chapterTitle={chapter.title}
      moduleCount={chapter.modules.length}
      module={module}
      bookAvailable={bookPdfPath() !== null}
    />
  );
}
