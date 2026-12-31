import "server-only";

import fs from "node:fs";
import path from "node:path";
import { load as loadYaml } from "js-yaml";
import { Marked } from "marked";
import { markedHighlight } from "marked-highlight";
import hljs from "highlight.js";
import { DEFAULT_LOCALE, type Locale } from "./i18n";
import { messages } from "@/messages";
import type {
  ChapterNav,
  ModuleDetail,
  ModuleSummary,
  PageRange,
  Part,
  Section,
  SectionStyle,
} from "./types";

// English source lives in content/chapters/<chapter>/; translations mirror the same file
// names under content/translations/<locale>/<chapter>/. Missing translations fall back to English.
const CONTENT_DIR = path.join(process.cwd(), "content", "chapters");
const TRANSLATIONS_DIR = path.join(process.cwd(), "content", "translations");

const CHAPTER_COUNT = 13;
const chapterList = (locale: Locale) =>
  Array.from({ length: CHAPTER_COUNT }, (_, i) => ({
    id: `chapter-${String(i + 1).padStart(2, "0")}`,
    number: i + 1,
    title: messages[locale].chapterTitles[i],
  }));

const SECTION_STYLES: Record<string, SectionStyle> = {
  "🎯": "objective",
  "🎭": "scenario",
  "🤔": "question-intro",
  "📖": "reveal",
  "🧪": "quiz",
  "💡": "takeaway",
  "🔑": "critical",
  "🔗": "navigation",
  "📋": "assessment",
};

const BLOCK_PATTERN = /```[^\n`]*\n([\s\S]*?)\n```/g;
const FRONT_MATTER_PATTERN = /^---\s*\n([\s\S]*?)\n---\s*\n/;

const marked = new Marked(
  markedHighlight({
    emptyLangClass: "hljs",
    langPrefix: "hljs language-",
    highlight(code, lang) {
      const language = hljs.getLanguage(lang) ? lang : "plaintext";
      return hljs.highlight(code, { language }).value;
    },
  }),
  { gfm: true },
);

/* ── Types used only on the server ─────────────────────────── */

export type QuestionRecord = {
  id: string;
  prompt: string;
  correctAnswer: string;
  rubric: string;
};

type ParsedModule = ModuleDetail & { questions: Record<string, QuestionRecord> };

type ParsedChapter = {
  id: string;
  number: number;
  title: string;
  overviewHtml: string[];
  modules: ParsedModule[];
};

/* ── Helpers ───────────────────────────────────────────────── */

function renderMarkdown(text: string, chapterId: string, locale: Locale): string {
  const prepared = text
    // ![alt](./assets/foo.png) -> /assets/foo.png
    .replace(/!\[([^\]]*)\]\(\.\/assets\/([^)]+)\)/g, "![$1](/assets/$2)")
    // [label](./03-module-foo.md) -> /chapter/<id>/module/03
    .replace(/\[([^\]]+)\]\(\.\/(\d+)-[^)]*\.md\)/g, `[$1](/${locale}/chapter/${chapterId}/module/$2)`);
  return marked.parse(prepared, { async: false }) as string;
}

function parsePageRange(raw: unknown): PageRange | null {
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const match = String(raw).trim().match(/^(\d+)\s*(?:-\s*(\d+))?$/);
  if (!match) throw new Error(`Invalid pdf_pages value: ${String(raw)}`);
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : start;
  if (start <= 0 || end < start) throw new Error(`Invalid pdf_pages value: ${String(raw)}`);
  return { start, end, label: start === end ? `${start}` : `${start}-${end}` };
}

function headingInfo(line: string): { title: string; style: SectionStyle } {
  const text = line.replace(/^#+/, "").trim();
  const [first] = text.split(/\s+/, 1);
  const style = SECTION_STYLES[first] ?? "default";
  return { title: style === "default" ? text : text.slice(first.length).trim(), style };
}

function splitSections(body: string): { heading: string | null; markdown: string }[] {
  const out: { heading: string | null; markdown: string }[] = [];
  let heading: string | null = null;
  let lines: string[] = [];
  const flush = () => {
    const markdown = lines.join("\n").trim();
    if (heading || markdown) out.push({ heading, markdown });
    lines = [];
  };
  for (const line of body.split("\n")) {
    if (line.startsWith("## ")) {
      flush();
      heading = line;
    } else {
      lines.push(line);
    }
  }
  flush();
  return out;
}

// "Module 3: Title", "Module 3 : Titre", "الوحدة 3: عنوان" -> the title alone.
const MODULE_PREFIX = /^[^\s:]+\s+\d+\s*:\s*/;
// "| 15 min |" in English/French, "| 15 دقيقة |" in Arabic.
const MINUTES = /\|\s*(\d+)\s*(?:min|دقيقة|دقائق)\s*\|/;

function parseModuleFile(filePath: string, chapterId: string, locale: Locale): ParsedModule {
  const raw = fs.readFileSync(filePath, "utf8");
  const fm = raw.match(FRONT_MATTER_PATTERN);
  const meta = (fm ? (loadYaml(fm[1]) as Record<string, unknown>) : null) ?? {};
  let body = fm ? raw.slice(fm[0].length) : raw;

  const stem = path.basename(filePath, ".md");
  const id = stem.match(/^(\d+)/)?.[1] ?? stem;
  const titleLine = body.split("\n").find((l) => l.trim().startsWith("# "));
  const title = titleLine ? titleLine.trim().slice(2).trim() : stem;
  if (titleLine) body = body.replace(titleLine, "");

  const sections: Section[] = [];
  const questions: Record<string, QuestionRecord> = {};
  const questionIds: string[] = [];
  const quizIds: string[] = [];
  let questionCounter = 0;

  splitSections(body).forEach((raw, index) => {
    const { title: sectionTitle, style } = raw.heading
      ? headingInfo(raw.heading)
      : { title: "", style: "default" as SectionStyle };
    const parts: Part[] = [];
    let pending: QuestionRecord | null = null;
    let cursor = 0;

    for (const match of raw.markdown.matchAll(BLOCK_PATTERN)) {
      const before = raw.markdown.slice(cursor, match.index);
      if (before.trim()) parts.push({ type: "markdown", html: renderMarkdown(before, chapterId, locale) });
      cursor = match.index! + match[0].length;

      const block = match[1].trim();
      const newline = block.indexOf("\n");
      const label = (newline === -1 ? block : block.slice(0, newline)).replace(/:$/, "").trim();
      const content = newline === -1 ? "" : block.slice(newline + 1).trim();

      if (label.startsWith("QUESTION")) {
        questionCounter += 1;
        const qid = /^QUESTION_(\d+)$/.test(label) ? label : `QUESTION_AUTO_${questionCounter}`;
        pending = { id: qid, prompt: content, correctAnswer: "", rubric: "" };
        questions[qid] = pending;
        questionIds.push(qid);
        if (style === "quiz") quizIds.push(qid);
        parts.push({
          type: "question",
          id: qid,
          number: questionCounter,
          promptHtml: renderMarkdown(content, chapterId, locale),
        });
      } else if (label.startsWith("CORRECT_ANSWER") && pending) {
        pending.correctAnswer = content;
      } else if (label === "GRADING_RUBRIC" && pending) {
        pending.rubric = content;
      } else {
        // An ordinary code block: render it as-is.
        parts.push({ type: "markdown", html: renderMarkdown(match[0], chapterId, locale) });
      }
    }

    const rest = raw.markdown.slice(cursor);
    if (rest.trim()) parts.push({ type: "markdown", html: renderMarkdown(rest, chapterId, locale) });
    if (parts.length || sectionTitle) {
      sections.push({ id: `section-${index + 1}`, title: sectionTitle, style, parts });
    }
  });

  const minutes = body.match(MINUTES);
  const isAssessment = sections.some((s) => s.style === "assessment");

  return {
    id,
    chapterId,
    title: title.replace(MODULE_PREFIX, ""),
    position: 0,
    questionIds,
    quizIds: isAssessment ? questionIds : quizIds,
    isAssessment,
    estimatedMinutes: minutes ? Number(minutes[1]) : null,
    sections,
    toc: sections
      .filter((s) => s.title && s.style !== "default")
      .map((s) => ({ id: s.id, title: s.title, style: s.style })),
    pdfPages: parsePageRange(meta.pdf_pages),
    prevId: null,
    nextId: null,
    questions,
  };
}

function loadChapters(locale: Locale): ParsedChapter[] {
  return chapterList(locale).flatMap((chapter) => {
    const dir = path.join(CONTENT_DIR, chapter.id);
    if (!fs.existsSync(dir)) return [];
    const translatedDir = path.join(TRANSLATIONS_DIR, locale, chapter.id);
    const source = (file: string) => {
      const translated = path.join(translatedDir, file);
      return locale !== DEFAULT_LOCALE && fs.existsSync(translated) ? translated : path.join(dir, file);
    };

    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".md"))
      .sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b));

    const overviewFile = files.find((f) => f.startsWith("00-"));
    const overview = overviewFile ? parseModuleFile(source(overviewFile), chapter.id, locale) : null;
    const modules = files
      .filter((f) => f !== overviewFile)
      .map((f) => parseModuleFile(source(f), chapter.id, locale));
    if (!modules.length) return [];

    modules.forEach((m, i) => {
      m.position = i + 1;
      m.prevId = modules[i - 1]?.id ?? null;
      m.nextId = modules[i + 1]?.id ?? null;
    });

    const overviewHtml =
      overview?.sections.flatMap((s) =>
        s.parts.flatMap((p) => (p.type === "markdown" ? [p.html] : [])),
      ) ?? [];

    return [{ ...chapter, title: overview?.title || chapter.title, overviewHtml, modules }];
  });
}

/* Parse once in production; re-read on every request in dev so content edits show up. */
const cached = new Map<Locale, ParsedChapter[]>();
function chapters(locale: Locale): ParsedChapter[] {
  if (process.env.NODE_ENV === "development") return loadChapters(locale);
  if (!cached.has(locale)) cached.set(locale, loadChapters(locale));
  return cached.get(locale)!;
}

function summary(m: ParsedModule): ModuleSummary {
  return {
    id: m.id,
    chapterId: m.chapterId,
    title: m.title,
    position: m.position,
    questionIds: m.questionIds,
    quizIds: m.quizIds,
    isAssessment: m.isAssessment,
    estimatedMinutes: m.estimatedMinutes,
  };
}

/* ── Public API ────────────────────────────────────────────── */

export function getNav(locale: Locale): ChapterNav[] {
  const loaded = new Map(chapters(locale).map((c) => [c.id, c]));
  return chapterList(locale).map((c) => {
    const found = loaded.get(c.id);
    return {
      id: c.id,
      number: c.number,
      title: found?.title ?? c.title,
      active: Boolean(found),
      modules: found ? found.modules.map(summary) : [],
    };
  });
}

export function getChapter(locale: Locale, chapterId: string) {
  const c = chapters(locale).find((ch) => ch.id === chapterId);
  if (!c) return null;
  return { id: c.id, number: c.number, title: c.title, overviewHtml: c.overviewHtml, modules: c.modules.map(summary) };
}

export function getModule(locale: Locale, chapterId: string, moduleId: string): ModuleDetail | null {
  const m = chapters(locale)
    .find((c) => c.id === chapterId)
    ?.modules.find((mod) => mod.id === moduleId);
  if (!m) return null;
  const { questions: _private, ...publicModule } = m;
  return publicModule;
}

/** Server-only: includes the reference answer and rubric. */
export function getQuestion(
  locale: Locale,
  chapterId: string,
  moduleId: string,
  questionId: string,
): QuestionRecord | null {
  const m = chapters(locale)
    .find((c) => c.id === chapterId)
    ?.modules.find((mod) => mod.id === moduleId);
  return m?.questions[questionId] ?? null;
}

export function allModuleParams() {
  return chapters(DEFAULT_LOCALE).flatMap((c) => c.modules.map((m) => ({ chapterId: c.id, moduleId: m.id })));
}

export function aiConfigured(): boolean {
  const key = (process.env.OPENROUTER_API_KEY ?? "").trim();
  return key.length > 20 && !key.includes("...");
}

export function bookPdfPath(): string | null {
  const p = (process.env.BOOK_PDF_PATH ?? "").trim();
  return p && fs.existsSync(p) ? p : null;
}
