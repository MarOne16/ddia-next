import fs from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { bookPdfPath, getModule } from "@/lib/content";
import { DEFAULT_LOCALE } from "@/lib/i18n";

// Serves only the pages a module references, from the PDF at BOOK_PDF_PATH on this machine.
let source: { path: string; doc: PDFDocument } | null = null;
const excerpts = new Map<string, Uint8Array>();

export async function GET(_req: Request, ctx: { params: Promise<{ chapterId: string; moduleId: string }> }) {
  const { chapterId, moduleId } = await ctx.params;
  const pdfPath = bookPdfPath();
  const pages = getModule(DEFAULT_LOCALE, chapterId, moduleId)?.pdfPages;
  if (!pdfPath || !pages) return new Response("Not found", { status: 404 });

  const key = `${chapterId}/${moduleId}/${pages.label}`;
  let bytes = excerpts.get(key);
  if (!bytes) {
    if (source?.path !== pdfPath) {
      source = { path: pdfPath, doc: await PDFDocument.load(await fs.readFile(pdfPath), { ignoreEncryption: true }) };
    }
    if (pages.end > source.doc.getPageCount()) return new Response("Page range out of bounds", { status: 400 });
    const out = await PDFDocument.create();
    const indices = Array.from({ length: pages.end - pages.start + 1 }, (_, i) => pages.start - 1 + i);
    (await out.copyPages(source.doc, indices)).forEach((p) => out.addPage(p));
    bytes = await out.save();
    excerpts.set(key, bytes);
  }

  return new Response(Buffer.from(bytes), {
    headers: { "Content-Type": "application/pdf", "Cache-Control": "private, max-age=3600" },
  });
}
