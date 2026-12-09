import "server-only";

import { GoogleGenAI } from "@google/genai";
import { messages } from "@/messages";
import type { Locale } from "./i18n";
import type { GradeResult } from "./types";

function fallback(correctAnswer: string, warning: string): GradeResult {
  return { score: null, feedback: "", strengths: [], keyMissing: [], fallbackUsed: true, warning, correctAnswer };
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.map((v) => String(v).trim()).filter(Boolean) : [];
}

function buildPrompt(
  question: string,
  correctAnswer: string,
  rubric: string,
  studentAnswer: string,
  language: string,
) {
  return `You are a supportive but rigorous tutor for a data engineering course
based on "Designing Data-Intensive Applications" by Martin Kleppmann.

Your job is to evaluate a student's answer against the correct answer and grading rubric.

RULES:
- Be encouraging but honest. Never say "great answer!" if the answer is wrong.
- Identify SPECIFIC things the student got right (quote their words).
- Identify SPECIFIC misconceptions or gaps (explain WHY they're wrong).
- Do NOT just repeat the correct answer. Guide them toward it.
- If the answer is mostly correct, celebrate it and point out minor gaps.
- If the answer is wrong, explain the correct reasoning step by step.
- Give a score from 1-5:
  1 = Completely off track
  2 = Shows some understanding but major gaps
  3 = On the right track but missing key points
  4 = Good answer with minor gaps
  5 = Excellent, comprehensive answer
- Keep your feedback concise (150-300 words max).
- Use markdown formatting for readability.
- Write "feedback", "key_missing" and "strengths" in ${language}, whatever language the
  student used. Keep the JSON keys in English. Technical terms may stay in English
  where that is the usual practice.

Respond in this exact JSON format:
{
  "score": <1-5>,
  "feedback": "<your markdown-formatted feedback>",
  "key_missing": ["<concept 1 they missed>", "<concept 2>"],
  "strengths": ["<thing they got right 1>", "<thing 2>"]
}

## Question
${question}

## Correct Answer
${correctAnswer}

## Grading Rubric
${rubric}

## Student's Answer
${studentAnswer}

Evaluate the student's answer now.`;
}

/* Gemini returns 429/5xx when a model is briefly overloaded. Retry those with backoff. */
const RETRY_DELAYS_MS = [1000, 2000, 4000];
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function isRetryable(error: unknown) {
  const status = (error as { status?: unknown })?.status;
  // No status means the request never got a response (network error, timeout).
  return typeof status !== "number" || RETRYABLE_STATUS.has(status);
}

async function withRetry<T>(call: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call();
    } catch (error) {
      const delay = RETRY_DELAYS_MS[attempt];
      if (delay === undefined || !isRetryable(error)) throw error;
      const status = (error as { status?: unknown })?.status ?? "network";
      console.warn(`Gemini call failed (${status}), retrying in ${delay}ms (attempt ${attempt + 2}/${RETRY_DELAYS_MS.length + 1})`);
      await new Promise((r) => setTimeout(r, delay + Math.random() * 250));
    }
  }
}

export async function gradeAnswer(input: {
  question: string;
  correctAnswer: string;
  rubric: string;
  studentAnswer: string;
  locale: Locale;
}): Promise<GradeResult> {
  const t = messages[input.locale];
  const apiKey = (process.env.GEMINI_API_KEY ?? "").trim();
  const model = (process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite").trim();
  if (apiKey.length < 20 || apiKey.includes("...")) return fallback(input.correctAnswer, t.api.noKey);

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await withRetry(() =>
      ai.models.generateContent({
        model,
        contents: buildPrompt(input.question, input.correctAnswer, input.rubric, input.studentAnswer, t.languageName),
        config: { temperature: 0.3, maxOutputTokens: 2048, responseMimeType: "application/json" },
      }),
    );
    const payload = JSON.parse(response.text ?? "{}") as Record<string, unknown>;
    const rawScore = Number(payload.score);
    return {
      score: Number.isInteger(rawScore) && rawScore >= 1 && rawScore <= 5 ? rawScore : null,
      feedback: String(payload.feedback ?? "").trim(),
      strengths: strings(payload.strengths),
      keyMissing: strings(payload.key_missing),
      fallbackUsed: false,
      warning: null,
      correctAnswer: input.correctAnswer,
    };
  } catch (error) {
    console.error("Gemini grading failed:", error);
    return fallback(input.correctAnswer, t.api.failed);
  }
}
