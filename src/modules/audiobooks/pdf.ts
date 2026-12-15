/**
 * Reads the text of a PDF in the browser with pdf.js (loaded only when a learner opens an
 * uploaded book). Nothing is executed from the PDF: we only read its text layer.
 */
import type { BookChapter } from './types';

export const MAX_PAGES = 400;

export async function extractPdfPages(data: ArrayBuffer): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data, enableXfa: false });
  const doc = await task.promise;
  const pages: string[] = [];
  try {
    for (let i = 1; i <= Math.min(doc.numPages, MAX_PAGES); i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let text = '';
      for (const item of content.items) {
        if (!('str' in item)) continue;
        text += item.str;
        text += item.hasEOL ? '\n' : item.str.endsWith(' ') ? '' : ' ';
      }
      pages.push(text);
      page.cleanup();
    }
  } finally {
    void task.destroy();
  }
  return pages;
}

/** Joins hyphenated line breaks and collapses whitespace. */
export function cleanPageText(raw: string): string {
  return raw
    .replace(/(\w)-\n(\w)/g, '$1$2')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ABBR = /^(mr|mrs|ms|dr|st|vs|etc|e\.g|i\.e|jr|sr|prof|no)\.$/i;

/** Splits text into sentences (keeps closing quotes with their sentence). */
export function splitSentences(text: string): string[] {
  const t = cleanPageText(text);
  if (!t) return [];
  const parts = t.match(/[^.!?…]+(?:[.!?…]+["”’)\]]*|$)/g) ?? [t];
  const out: string[] = [];
  for (const raw of parts) {
    const s = raw.trim();
    if (!s) continue;
    const prev = out[out.length - 1];
    // Join after abbreviations ("Mr. Smith"), before lowercase continuations ("“Really?” she asked")
    // and pieces with no letters ("1.").
    if (prev && (ABBR.test(prev.split(' ').pop() ?? '') || /^[a-z]/.test(s) || !/\p{L}/u.test(s))) {
      out[out.length - 1] = `${prev} ${s}`;
    } else out.push(s);
  }
  return out;
}

/** One chapter per PDF page (empty pages are skipped); sentences grouped in paragraphs of 4. */
export function pagesToChapters(pages: string[]): BookChapter[] {
  const chapters: BookChapter[] = [];
  pages.forEach((page, i) => {
    const sentences = splitSentences(page);
    if (!sentences.length) return;
    const paragraphs = [];
    for (let k = 0; k < sentences.length; k += 4) paragraphs.push(sentences.slice(k, k + 4).map((en) => ({ en, es: '' })));
    chapters.push({ title: `Page ${i + 1}`, titleEs: `Página ${i + 1}`, paragraphs, page: i });
  });
  return chapters;
}
