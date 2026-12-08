import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModuleView } from "@/components/ModuleView";
import { aiConfigured, allModuleParams, bookPdfPath, getChapter, getModule, getNav } from "@/lib/content";

type Params = { params: Promise<{ chapterId: string; moduleId: string }> };

export function generateStaticParams() {
  return allModuleParams();
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { chapterId, moduleId } = await params;
  return { title: getModule(chapterId, moduleId)?.title ?? "Module" };
}

export default async function ModulePage({ params }: Params) {
  const { chapterId, moduleId } = await params;
  const chapter = getChapter(chapterId);
  const module = getModule(chapterId, moduleId);
  if (!chapter || !module) notFound();

  return (
    <ModuleView
      nav={getNav()}
      aiConfigured={aiConfigured()}
      chapterTitle={chapter.title}
      moduleCount={chapter.modules.length}
      module={module}
      bookAvailable={bookPdfPath() !== null}
    />
  );
}
