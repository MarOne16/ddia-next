<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Writing a new chapter

A chapter is a folder of Markdown files that `lib/content.ts` parses. Chapter 1
(`content/chapters/chapter-01/`) is the reference implementation. Read its files before writing a
new chapter, and copy their structure, tone and depth. The source material is *Designing
Data-Intensive Applications*, 2nd edition (Kleppmann & Riccomini). If the user has the book PDF,
`BOOK_PDF_PATH` in `.env.local` points to it. Read the chapter's pages from it and base every
module on what the book actually says. Never invent claims and attribute them to the book.

### Workflow

1. **Read the chapter in the book** and list its main topics. Each topic that involves a real
   trade-off becomes one module. Chapter 1 has 9 topic modules plus a final assessment. Aim for
   about 6–10 topic modules, sized to the chapter.
2. **Create `content/chapters/chapter-NN/`**, with NN zero-padded to match the ids in
   `lib/content.ts` (`chapter-02` … `chapter-13`). A chapter shows as active in the nav as soon as
   its folder holds at least one module. Chapter titles for every language live in
   `messages/{en,fr,ar}.ts` → `chapterTitles`.
3. **Write `00-chapter-overview.md`**, then the modules `01-module-<slug>.md` …, and finish with
   `NN-module-final-assessment.md`. Files are ordered by their numeric prefix. `00-` is the
   overview, not a module.
4. **Translate every file** into French and Arabic (see "Translations" below).
5. **Verify** with `pnpm check:translations`, `pnpm typecheck` and `pnpm build`. Open the chapter
   in `pnpm dev` in all three languages.

### File format (must match exactly; the parser depends on it)

- **Front matter** (topic modules): give the printed page range of the book section the module
  covers. `pdf_pages` drives the "Book p. …" panel and must be a page number inside the PDF.
  ```
  ---
  book_pages: "53-58"
  pdf_pages: "53-58"
  ---
  ```
- **Title**: one `# Module N: Title` line. The `Module N:` prefix is stripped for display. The
  overview uses `# Chapter N: Title`, and that becomes the chapter title.
- **Sections** are `## ` headings. The first word of a heading may be an emoji that sets the
  section style (`SECTION_STYLES` in `lib/content.ts`). Use them in this order, as chapter 1 does:
  - `## 🎯 Learning Objective`: one or two sentences
  - `## 🎭 Situation: …`: a concrete, realistic scenario with real numbers and a quoted stakeholder
  - `## 🤔 YOUR TURN — …`: a question the learner answers *before* the explanation
  - `## 📖 The Reveal: …`: the book's explanation, with an image if one helps
  - more `🤔` / `📖` pairs as the topic needs, with `🔑 Critical Concept` for the key idea
  - `## 🧪 Checkpoint Quiz` with `### Q1: …` sub-questions
  - `## 💡 Key Takeaway`: one bold blockquote, the sentence you'd say in an interview
  - `## 🔗 What's Next`, or just a closing link line `→ [Module N+1: …](./NN-module-….md)`
  - The final assessment uses `## 🎯 Purpose`, `## 📋 Assessment Structure`, then plain
    `## Scenario N: …` headings with a `**Difficulty: ⭐⭐⭐**` line.
  Headings without one of those emojis render as plain sections and don't appear in the
  "On this page" list.
- **Questions** are fenced code blocks whose first line is a label:
  ````
  ```
  QUESTION_1:
  The prompt (Markdown is fine).
  ```

  ```
  CORRECT_ANSWER_1:
  The reference answer.

  GRADING_RUBRIC:
  - What a good answer must contain, common misconceptions, bonus points
  ```
  ````
  - Number the `🤔 YOUR TURN` questions `QUESTION_1`, `QUESTION_2`, … in order. Quiz and
    assessment questions use a bare `QUESTION:` / `CORRECT_ANSWER:` (they get auto ids).
  - Every question needs a `CORRECT_ANSWER` block right after it. `GRADING_RUBRIC:` goes inside the
    answer block. The grader (`lib/grader.ts`) sends the prompt, answer and rubric to an LLM through OpenRouter.
  - Content after a question stays locked until it's answered, so put the explanation *after* the
    question it reveals.
  - Answers are saved per `chapter/module/QUESTION_ID`. Never renumber the questions of a chapter
    that's already published, or learners' saved progress stops matching.
  - Any other fenced block (diagrams, SQL, ASCII art) renders as a normal code block.
- **Images** go in `public/assets/` and are referenced as `![Alt text](./assets/name.png)`.
- **Links between modules** use `[Label](./NN-module-slug.md)`. They are rewritten to app routes
  in the current language.
- **Overview table**: the `00-` file's module table ends each row with `| 15 min |`. That column is
  parsed for the time estimate (`| 15 دقيقة |` in Arabic).

### Writing style

- Teach by making the learner decide first: every module opens with a scenario and a question,
  and the explanation comes after.
- Ground every module in the book's argument. Quote Kleppmann sparingly and accurately.
- Use concrete numbers, real tools (PostgreSQL, Kafka, Snowflake, …) and realistic company
  contexts. Present trade-offs as trade-offs, and say "it depends" when it does, giving the
  deciding factors.
- Rubrics should be specific and checkable: what must be present, the key insight, common
  misconceptions, and bonus points.

### Translations

English is the source. Translations live in `content/translations/<locale>/<chapter>/` with **the
same file names**. Any file without a translation falls back to English. When translating:

- Translate the prose, questions, answers and rubrics. Keep code, SQL, identifiers, product names
  and ASCII diagrams unchanged. Give the English term in parentheses the first time a technical
  term appears in Arabic.
- Keep exactly the same front matter, block labels (`QUESTION_1:`, `CORRECT_ANSWER_1:`,
  `GRADING_RUBRIC:`, …), leading heading emojis, image paths and link targets.
- Titles: `# Module N : Titre` (fr), `# الوحدة N: عنوان` (ar). Arabic uses Modern Standard Arabic,
  and `←` for "next" arrows because the text runs right to left.
- Run `pnpm check:translations`. It fails if any translation's structure differs from the English
  source.
- New UI strings go in `messages/en.ts`, with the same key in `messages/fr.ts` and
  `messages/ar.ts` (TypeScript enforces this).
