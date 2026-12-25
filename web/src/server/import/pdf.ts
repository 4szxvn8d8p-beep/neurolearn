/**
 * Page-wise PDF text extraction with PDF.js (pdfjs-dist, Node build).
 * The physical page number (from 1) is kept for every page and chunk.
 * The PDF is treated as data only: no scripts, no eval, no fonts loaded.
 */
export type ExtractedPage = {
  pageNo: number;
  text: string;
  heading: string | null;
  warning: "no_text" | "columns" | null;
};

type TextItem = { str: string; transform: number[]; width: number; hasEOL?: boolean };

export class PdfReadError extends Error {}

export async function extractPdf(bytes: Uint8Array, maxPages: number): Promise<{ pageCount: number; pages: ExtractedPage[] }> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    disableFontFace: true,
    useSystemFonts: false,
    enableXfa: false,
    verbosity: 0,
  });
  let doc;
  try {
    doc = await task.promise;
  } catch (e) {
    await task.destroy();
    const name = e instanceof Error ? e.name : "";
    // log only the error type, never document content
    console.warn(`[import] PDF.js could not open the file: ${name || "unknown error"}${e instanceof Error ? ` (${e.message.slice(0, 120)})` : ""}`);
    throw new PdfReadError(name === "PasswordException" ? "encrypted" : "unreadable");
  }
  try {
    const pageCount = doc.numPages;
    if (pageCount > maxPages) return { pageCount, pages: [] };
    const pages: ExtractedPage[] = [];
    for (let n = 1; n <= pageCount; n++) {
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items = (content.items as TextItem[]).filter((i) => typeof i.str === "string");
      pages.push(layoutPage(n, items, viewport.width));
      page.cleanup();
    }
    return { pageCount, pages };
  } finally {
    await task.destroy();
  }
}

/** Groups text items into lines by baseline, orders them top-down, left-right. */
export function layoutPage(pageNo: number, items: TextItem[], pageWidth: number): ExtractedPage {
  const lines = new Map<number, TextItem[]>();
  for (const it of items) {
    if (!it.str) continue;
    const y = Math.round(it.transform[5] / 3) * 3;
    const key = [...lines.keys()].find((k) => Math.abs(k - y) <= 3) ?? y;
    const arr = lines.get(key) ?? [];
    arr.push(it);
    lines.set(key, arr);
  }
  let wideGaps = 0;
  const textLines = [...lines.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, row]) => {
      row.sort((a, b) => a.transform[4] - b.transform[4]);
      let out = "";
      let lastEnd: number | null = null;
      for (const it of row) {
        const x = it.transform[4];
        if (lastEnd !== null && x - lastEnd > pageWidth * 0.25 && it.str.trim()) wideGaps++;
        out += it.str;
        lastEnd = x + (it.width || 0);
      }
      return out.replace(/\s+/g, " ").trim();
    })
    .filter(Boolean);
  const text = textLines.join("\n");
  const meaningful = text.replace(/[^\p{L}\p{N}]/gu, "").length;
  const heading = pickHeading(textLines);
  const warning = meaningful < 20 ? "no_text" : wideGaps >= 4 ? "columns" : null;
  return { pageNo, text, heading, warning };
}

/** First short line that is not an all-caps running header. */
function pickHeading(lines: string[]): string | null {
  for (const l of lines.slice(0, 6)) {
    const letters = l.replace(/[^\p{L}]/gu, "");
    if (l.length < 3 || l.length > 60 || letters.length < 3) continue;
    if (letters === letters.toUpperCase()) continue;
    return l;
  }
  return null;
}

/**
 * Splits a page into chunks of about 1 600 characters, overlapping at most 150
 * characters within the same page. Prefers sentence or line boundaries.
 */
export function chunkPage(text: string, size = 1600, overlap = 150): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= size) return [clean];
  const out: string[] = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(clean.length, start + size);
    if (end < clean.length) {
      const window = clean.slice(start, end);
      const cut = Math.max(window.lastIndexOf("\n"), window.lastIndexOf(". "));
      if (cut > size * 0.5) end = start + cut + 1;
    }
    out.push(clean.slice(start, end).trim());
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return out.filter(Boolean);
}
