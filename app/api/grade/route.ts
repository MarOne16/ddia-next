import { NextResponse } from "next/server";
import { getQuestion } from "@/lib/content";
import { gradeAnswer } from "@/lib/grader";
import { DEFAULT_LOCALE, fmt, hasLocale } from "@/lib/i18n";
import { messages } from "@/messages";

const MIN_ANSWER_LENGTH = 50;
const MAX_ANSWER_LENGTH = 8000;

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: messages[DEFAULT_LOCALE].api.invalidJson }, { status: 400 });
  }

  const rawLang = String(body.lang ?? "");
  const lang = hasLocale(rawLang) ? rawLang : DEFAULT_LOCALE;
  const t = messages[lang].api;

  const chapterId = String(body.chapterId ?? "");
  const moduleId = String(body.moduleId ?? "");
  const questionId = String(body.questionId ?? "");
  const answer = String(body.answer ?? "").trim();

  if (answer.length < MIN_ANSWER_LENGTH) {
    return NextResponse.json({ error: fmt(t.tooShort, { min: MIN_ANSWER_LENGTH }) }, { status: 400 });
  }
  if (answer.length > MAX_ANSWER_LENGTH) {
    return NextResponse.json({ error: t.tooLong }, { status: 400 });
  }

  const question = getQuestion(lang, chapterId, moduleId, questionId);
  if (!question) return NextResponse.json({ error: t.unknownQuestion }, { status: 404 });

  const result = await gradeAnswer({
    question: question.prompt,
    correctAnswer: question.correctAnswer,
    rubric: question.rubric,
    studentAnswer: answer,
    locale: lang,
  });
  return NextResponse.json(result);
}
