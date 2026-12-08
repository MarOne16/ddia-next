import { NextResponse } from "next/server";
import { getQuestion } from "@/lib/content";
import { gradeAnswer } from "@/lib/grader";

const MIN_ANSWER_LENGTH = 50;
const MAX_ANSWER_LENGTH = 8000;

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const chapterId = String(body.chapterId ?? "");
  const moduleId = String(body.moduleId ?? "");
  const questionId = String(body.questionId ?? "");
  const answer = String(body.answer ?? "").trim();

  if (answer.length < MIN_ANSWER_LENGTH) {
    return NextResponse.json({ error: `Answers need at least ${MIN_ANSWER_LENGTH} characters.` }, { status: 400 });
  }
  if (answer.length > MAX_ANSWER_LENGTH) {
    return NextResponse.json({ error: "That answer is too long." }, { status: 400 });
  }

  const question = getQuestion(chapterId, moduleId, questionId);
  if (!question) return NextResponse.json({ error: "Unknown question." }, { status: 404 });

  const result = await gradeAnswer({
    question: question.prompt,
    correctAnswer: question.correctAnswer,
    rubric: question.rubric,
    studentAnswer: answer,
  });
  return NextResponse.json(result);
}
