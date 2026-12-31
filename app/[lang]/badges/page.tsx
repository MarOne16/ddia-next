import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgesView } from "@/components/BadgesView";
import { aiConfigured, getNav } from "@/lib/content";
import { hasLocale } from "@/lib/i18n";
import { messages } from "@/messages";

export async function generateMetadata({ params }: PageProps<"/[lang]/badges">): Promise<Metadata> {
  const { lang } = await params;
  return { title: messages[hasLocale(lang) ? lang : "en"].game.badgesPage.title };
}

export default async function BadgesPage({ params }: PageProps<"/[lang]/badges">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return <BadgesView nav={getNav(lang)} aiConfigured={aiConfigured()} />;
}
