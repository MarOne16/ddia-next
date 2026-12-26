import "server-only";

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

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-3.6-flash";
// A different vendor, so an overload at Google doesn't take the fallback down too.
const DEFAULT_FALLBACK_MODELS = "deepseek/deepseek-v4.1-flash";
/* Give up after this long in total, so a learner never waits much longer than this for a verdict. */
const TOTAL_TIMEOUT_MS = 20_000;
const RETRY_DELAYS_MS = [1000, 2000];
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
/* OpenRouter rejects a `models` array longer than this, so longer chains go out in several requests. */
const MAX_MODELS_PER_REQUEST = 3;

class OpenRouterError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = "OpenRouterError";
  }
}

function isRetryable(error: unknown) {
  if (!(error instanceof OpenRouterError)) return false;
  // No status means the request never got a response (network error).
  return error.status === null || RETRYABLE_STATUS.has(error.status);
}

function modelList(): string[] {
  const primary = (process.env.OPENROUTER_MODEL ?? "").trim() || DEFAULT_MODEL;
  const fallbacks = (process.env.OPENROUTER_FALLBACK_MODELS ?? DEFAULT_FALLBACK_MODELS)
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return [...new Set([primary, ...fallbacks])];
}

/* One request. OpenRouter tries the models in order and moves to the next one when a model is down. */
async function complete(apiKey: string, models: string[], prompt: string, signal: AbortSignal): Promise<string> {
  let res: Response;
  try {
    res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(models.length > 1 ? { models } : { model: models[0] }),
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 2048,
        response_format: { type: "json_object" },
      }),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new OpenRouterError(`network error: ${(error as Error).message}`, null);
  }

  const body = (await res.json().catch(() => null)) as {
    error?: { code?: number; message?: string };
    model?: string;
    choices?: { message?: { content?: string }; error?: { code?: number; message?: string } }[];
  } | null;
  const err = body?.error ?? body?.choices?.[0]?.error;
  if (!res.ok || err) {
    const status = !res.ok ? res.status : typeof err?.code === "number" ? err.code : 500;
    throw new OpenRouterError(err?.message ?? `HTTP ${res.status}`, status);
  }
  const content = body?.choices?.[0]?.message?.content;
  if (!content) throw new OpenRouterError("empty response", 502);
  if (body?.model && body.model !== models[0]) console.warn(`OpenRouter fell back from ${models[0]} to ${body.model}`);
  return content;
}

/* Walk the chain a few models at a time, moving to the next group only when the current one is down. */
async function completeChain(apiKey: string, models: string[], prompt: string, signal: AbortSignal): Promise<string> {
  for (let i = 0; ; i += MAX_MODELS_PER_REQUEST) {
    const group = models.slice(i, i + MAX_MODELS_PER_REQUEST);
    try {
      return await complete(apiKey, group, prompt, signal);
    } catch (error) {
      const next = models[i + MAX_MODELS_PER_REQUEST];
      if (!next || signal.aborted || !isRetryable(error)) throw error;
      console.warn(`OpenRouter models ${group.join(", ")} unavailable, trying ${next}`);
    }
  }
}

async function withRetry<T>(signal: AbortSignal, call: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call();
    } catch (error) {
      const delay = RETRY_DELAYS_MS[attempt];
      if (delay === undefined || signal.aborted || !isRetryable(error)) throw error;
      const status = (error as OpenRouterError).status ?? "network";
      console.warn(`OpenRouter call failed (${status}), retrying in ${delay}ms (attempt ${attempt + 2}/${RETRY_DELAYS_MS.length + 1})`);
      await new Promise((r) => setTimeout(r, delay + Math.random() * 250));
    }
  }
}

/* Some models wrap JSON in a ```json fence even when asked for a JSON object. */
function parseJson(text: string): Record<string, unknown> {
  const unfenced = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(unfenced) as Record<string, unknown>;
}

export async function gradeAnswer(input: {
  question: string;
  correctAnswer: string;
  rubric: string;
  studentAnswer: string;
  locale: Locale;
}): Promise<GradeResult> {
  const t = messages[input.locale];
  const apiKey = (process.env.OPENROUTER_API_KEY ?? "").trim();
  if (apiKey.length < 20 || apiKey.includes("...")) return fallback(input.correctAnswer, t.api.noKey);

  try {
    const signal = AbortSignal.timeout(TOTAL_TIMEOUT_MS);
    const prompt = buildPrompt(input.question, input.correctAnswer, input.rubric, input.studentAnswer, t.languageName);
    const text = await withRetry(signal, () => completeChain(apiKey, modelList(), prompt, signal));
    const payload = parseJson(text);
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
    console.error("AI grading failed:", error);
    return fallback(input.correctAnswer, t.api.failed);
  }
}
