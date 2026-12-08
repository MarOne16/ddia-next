import { notFound } from "next/navigation";
import { HomeView } from "@/components/HomeView";
import { aiConfigured, getNav } from "@/lib/content";
import { hasLocale } from "@/lib/i18n";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return <HomeView nav={getNav(lang)} aiConfigured={aiConfigured()} />;
}
