# DDIA Interactive (Next.js)

An interactive, learn-by-doing course companion for *Designing Data-Intensive Applications*.
Each module is a scenario: you write your answer, get scored feedback from an LLM (via OpenRouter), then see the reference answer.

## Run it

```bash
pnpm install
cp .env.example .env.local   # then add your OpenRouter key
pnpm dev                      # http://localhost:3000
```

- **AI feedback:** create a key at https://openrouter.ai/keys and set `OPENROUTER_API_KEY`. Grading uses `google/gemini-3.6-flash` and falls back to `deepseek/deepseek-v4.1-flash`. Override them with `OPENROUTER_MODEL` and `OPENROUTER_FALLBACK_MODELS`.
  Without one, the app still works and shows the reference answers.
- **Book pages (optional):** set `BOOK_PDF_PATH` to the absolute path of your own copy of the book PDF.
  Modules with `pdf_pages` in their front matter then get a "Book p. …" side panel. The PDF is never copied into the project.

## How it's built

- Next.js (App Router) + TypeScript + Tailwind CSS
- `content/chapters/<chapter>/NN-*.md`: course modules, parsed at build time by `lib/content.ts`
  - `## 🎯 …`, `## 🎭 …` and similar headings set the section style
  - ```` ```QUESTION_1 ````, ```` ```CORRECT_ANSWER_1 ```` and ```` ```GRADING_RUBRIC ```` blocks define questions
- `app/api/grade`: grades an answer with an LLM through OpenRouter. Reference answers and rubrics stay on the server until you submit.
- Progress is stored in your browser (localStorage), so there's no database to set up.
- Languages: English, French and Arabic (right-to-left). Every page lives under `/en`, `/fr` or `/ar`,
  and `/` redirects based on your saved choice or your browser's language (`proxy.ts`).
  UI strings are in `messages/`. Translated lessons are in `content/translations/<locale>/`, and any
  lesson without a translation falls back to English. Run `pnpm check:translations` after editing them.
- Adding a chapter: see "Writing a new chapter" in `AGENTS.md`.
