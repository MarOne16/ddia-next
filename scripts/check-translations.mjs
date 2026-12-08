// Checks that translated lessons keep the structure the app relies on:
// front matter, question/answer/rubric block labels, section emojis, links and images.
// Usage: node scripts/check-translations.mjs
import fs from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..", "content");
const src = path.join(root, "chapters");
const tr = path.join(root, "translations");

const frontMatter = (t) => t.match(/^---\s*\n([\s\S]*?)\n---/)?.[1].trim() ?? "";
const labels = (t) =>
  [...t.matchAll(/```[^\n`]*\n([\s\S]*?)\n```/g)]
    .map((m) => m[1].trim().split("\n")[0].replace(/:$/, "").trim())
    .filter((l) => /^(QUESTION|CORRECT_ANSWER|GRADING_RUBRIC)/.test(l))
    .join(" ");
const rubrics = (t) => (t.match(/^GRADING_RUBRIC:?\s*$/gm) ?? []).length;
const emojis = (t) =>
  t.split("\n").filter((l) => l.startsWith("## ")).map((l) => l.slice(3).trim().split(/\s+/)[0]).filter((e) => /\p{Extended_Pictographic}/u.test(e)).join(" ");
const links = (t) => [...t.matchAll(/\]\((\.\/[^)]+)\)/g)].map((m) => m[1]).join(" ");
const minutes = (t) => [...t.matchAll(/\|\s*(\d+)\s*(?:min|دقيقة|دقائق)\s*\|/g)].map((m) => m[1]).join(" ");
const title = (t) => /^# /m.test(t);

let problems = 0;
for (const locale of fs.readdirSync(tr)) {
  for (const chapter of fs.readdirSync(path.join(tr, locale))) {
    for (const file of fs.readdirSync(path.join(tr, locale, chapter)).filter((f) => f.endsWith(".md"))) {
      const en = fs.readFileSync(path.join(src, chapter, file), "utf8");
      const xx = fs.readFileSync(path.join(tr, locale, chapter, file), "utf8");
      for (const [name, fn] of Object.entries({ frontMatter, labels, rubrics, emojis, links, minutes, title })) {
        const a = String(fn(en));
        const b = String(fn(xx));
        if (a !== b) {
          problems++;
          console.log(`✗ ${locale}/${chapter}/${file}: ${name} differs\n    en: ${a}\n    ${locale}: ${b}`);
        }
      }
    }
  }
}
console.log(problems ? `\n${problems} problem(s)` : "All translations match the source structure.");
process.exit(problems ? 1 : 0);
