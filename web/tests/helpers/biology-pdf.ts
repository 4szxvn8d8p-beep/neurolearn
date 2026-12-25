import { PDFDocument, StandardFonts } from "pdf-lib";

/** A small school PDF with normal sentences and no map scale (own notes of a learner). */
export async function biologyPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  const lines = [
    "Photosynthesis",
    "Photosynthesis is the process by which green plants use sunlight to make food.",
    "The process takes place in small structures called chloroplasts.",
    "Chloroplasts contain a green pigment called chlorophyll, which absorbs light energy.",
    "Plants take in carbon dioxide from the air through tiny openings called stomata.",
    "Water is absorbed by the roots and travels up the stem to the leaves.",
    "During the light reactions, water molecules are split and oxygen is released.",
    "Cellular respiration releases the energy stored in glucose.",
    "An enzyme is a protein that speeds up a chemical reaction.",
    "The nucleus is the control center of the cell.",
  ];
  lines.forEach((text, i) => page.drawText(text, { x: 60, y: 720 - i * 24, size: i === 0 ? 20 : 12, font }));
  return doc.save();
}
