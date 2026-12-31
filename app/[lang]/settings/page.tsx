import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SettingsView } from "@/components/SettingsView";
import { aiConfigured, getNav } from "@/lib/content";
import { hasLocale } from "@/lib/i18n";
import { messages } from "@/messages";

export async function generateMetadata({ params }: PageProps<"/[lang]/settings">): Promise<Metadata> {
  const { lang } = await params;
  return { title: messages[hasLocale(lang) ? lang : "en"].settings.title };
}

export default async function SettingsPage({ params }: PageProps<"/[lang]/settings">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return <SettingsView nav={getNav(lang)} aiConfigured={aiConfigured()} />;
}
