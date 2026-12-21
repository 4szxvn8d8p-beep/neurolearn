import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/** Builds small PDFs for tests: text pages or "scans" without a text layer. */
export async function makePdf(pages: Array<string | null>): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of pages) {
    const page = doc.addPage([595, 842]);
    if (text === null) {
      page.drawRectangle({ x: 50, y: 300, width: 400, height: 300, color: rgb(0.6, 0.6, 0.6) });
      continue;
    }
    let y = 780;
    for (const line of text.split("\n")) {
      page.drawText(line, { x: 50, y, size: 12, font });
      y -= 18;
    }
  }
  return doc.save();
}
