import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompeteView } from "@/components/CompeteView";
import { aiConfigured, getNav } from "@/lib/content";
import { hasLocale } from "@/lib/i18n";
import { messages } from "@/messages";

export async function generateMetadata({ params }: PageProps<"/[lang]/compete">): Promise<Metadata> {
  const { lang } = await params;
  return { title: messages[hasLocale(lang) ? lang : "en"].compete.title };
}

export default async function CompetePage({ params }: PageProps<"/[lang]/compete">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return <CompeteView nav={getNav(lang)} aiConfigured={aiConfigured()} />;
}
