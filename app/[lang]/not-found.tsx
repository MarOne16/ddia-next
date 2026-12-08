"use client";

import Link from "next/link";
import { useI18n } from "@/components/I18nProvider";

export default function NotFound() {
  const { m, href } = useI18n();
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <p className="mb-2 text-sm font-semibold text-accent">404</p>
        <h1 className="mb-3 text-2xl font-bold">{m.notFound.title}</h1>
        <Link href={href("/")} className="text-sm font-medium text-accent hover:text-accent-hover">
          {m.notFound.back}
        </Link>
      </div>
    </main>
  );
}
