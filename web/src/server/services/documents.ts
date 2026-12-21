import { createHash } from "node:crypto";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "../db/client";
import { chunks, documents, pages } from "../db/schema";
import { AppError, notFound } from "../errors";
import { newId } from "../ids";
import { now } from "../clock";
import { config } from "../config";
import { chunkPage, extractPdf, PdfReadError } from "../import/pdf";
import { promote, removeStored, removeTemp, saveTemp } from "../files/storage";
import { getArea, touchArea } from "./areas";

export type DocumentRow = typeof documents.$inferSelect;

export type ImportResult = { document: DocumentRow; duplicate: boolean };

/**
 * Import pipeline with the four states received → extracting → ready | failed
 * (spec page 8). Only fully finished imports become searchable.
 */
export async function importPdf(areaId: string, file: { name: string; bytes: Uint8Array }): Promise<ImportResult> {
  getArea(areaId);
  const cfg = config();
  const name = sanitizeName(file.name);
  if (!/\.pdf$/i.test(name)) throw new AppError("unsupported_type", 415);
  if (file.bytes.byteLength > cfg.maxUploadBytes) {
    throw new AppError("too_large", 413, false, undefined, { limitMb: Math.round(cfg.maxUploadBytes / 1024 / 1024) });
  }
  if (file.bytes.byteLength < 8 || Buffer.from(file.bytes.subarray(0, 5)).toString("latin1") !== "%PDF-") {
    throw new AppError("unsupported_type", 415);
  }
  const digest = createHash("sha256").update(file.bytes).digest("hex");
  const db = getDb();
  const existing = db
    .select()
    .from(documents)
    .where(and(eq(documents.areaId, areaId), eq(documents.digest, digest)))
    .get();
  if (existing && existing.state !== "failed") return { document: existing, duplicate: true };
  if (existing) deleteDocumentRecord(existing);

  const id = newId();
  const storageKey = newId();
  db.insert(documents)
    .values({ id, areaId, originalName: name, storageKey, digest, sizeBytes: file.bytes.byteLength, state: "received", createdAt: now() })
    .run();
  let tmp: string | null = null;
  try {
    tmp = saveTemp(file.bytes);
    db.update(documents).set({ state: "extracting" }).where(eq(documents.id, id)).run();
    const { pageCount, pages: extracted } = await extractPdf(file.bytes, cfg.maxPages);
    if (pageCount > cfg.maxPages) throw new AppError("too_many_pages", 422, false, undefined, { limit: cfg.maxPages, pageCount });
    if (pageCount === 0) throw new AppError("unreadable", 422);
    if (extracted.every((p) => p.warning === "no_text")) throw new AppError("no_text", 422);
    const warnings = new Set<string>();
    for (const p of extracted) if (p.warning) warnings.add(`page_${p.warning}`);
    db.transaction((tx) => {
      for (const p of extracted) {
        tx.insert(pages)
          .values({ documentId: id, pageNo: p.pageNo, charCount: p.text.length, selected: p.warning !== "no_text", heading: p.heading, warning: p.warning })
          .run();
        if (p.warning === "no_text") continue;
        chunkPage(p.text).forEach((body, ordinal) => {
          tx.insert(chunks).values({ documentId: id, pageNo: p.pageNo, ordinal, body }).run();
        });
      }
      promote(tmp!, storageKey);
      tmp = null;
      tx.update(documents)
        .set({ state: "ready", pageCount, warnings: [...warnings] })
        .where(eq(documents.id, id))
        .run();
    });
    touchArea(areaId);
    return { document: getDocument(id), duplicate: false };
  } catch (e) {
    removeTemp(tmp);
    const code = e instanceof AppError ? e.code : e instanceof PdfReadError ? e.message : "import_failed";
    // discard partial index entries
    db.delete(chunks).where(eq(chunks.documentId, id)).run();
    db.delete(pages).where(eq(pages.documentId, id)).run();
    removeStored(storageKey);
    db.update(documents).set({ state: "failed", errorCode: code }).where(eq(documents.id, id)).run();
    if (e instanceof AppError) throw e;
    throw new AppError(code === "encrypted" || code === "unreadable" ? code : "import_failed", 422);
  }
}

function sanitizeName(n: string): string {
  const base = n.split(/[\\/]/).pop() ?? "dokument.pdf";
  return base.replace(/[\u0000-\u001f<>"]/g, "").slice(0, 160) || "dokument.pdf";
}

export function getDocument(id: string): DocumentRow {
  const d = getDb().select().from(documents).where(eq(documents.id, id)).get();
  if (!d) throw notFound("document_not_found");
  getArea(d.areaId);
  return d;
}

export function listDocuments(areaId: string) {
  const db = getDb();
  const docs = db.select().from(documents).where(eq(documents.areaId, areaId)).orderBy(asc(documents.createdAt)).all();
  const pageRows = docs.length
    ? db.select().from(pages).where(inArray(pages.documentId, docs.map((d) => d.id))).orderBy(asc(pages.pageNo)).all()
    : [];
  return docs.map((d) => {
    const ps = pageRows.filter((p) => p.documentId === d.id);
    return { ...d, selectedPages: ps.filter((p) => p.selected).map((p) => p.pageNo), pages: ps };
  });
}

export function documentDetail(id: string) {
  const d = getDocument(id);
  const db = getDb();
  const ps = db.select().from(pages).where(eq(pages.documentId, id)).orderBy(asc(pages.pageNo)).all();
  const cs = db.select().from(chunks).where(eq(chunks.documentId, id)).orderBy(asc(chunks.pageNo), asc(chunks.ordinal)).all();
  return {
    ...d,
    pages: ps.map((p) => ({
      ...p,
      text: cs
        .filter((c) => c.pageNo === p.pageNo)
        .map((c) => c.body)
        .join("\n"),
      chunkIds: cs.filter((c) => c.pageNo === p.pageNo).map((c) => c.id),
    })),
  };
}

/** Page selection limits analysis, coach and quiz alike (questionnaire item 19). */
export function setSelectedPages(id: string, selected: number[]) {
  const d = getDocument(id);
  if (d.state !== "ready") throw new AppError("document_not_ready", 409);
  const db = getDb();
  const ps = db.select().from(pages).where(eq(pages.documentId, id)).all();
  const wanted = new Set(selected);
  db.transaction((tx) => {
    for (const p of ps) {
      const sel = wanted.has(p.pageNo) && p.warning !== "no_text";
      tx.update(pages)
        .set({ selected: sel })
        .where(and(eq(pages.documentId, id), eq(pages.pageNo, p.pageNo)))
        .run();
    }
  });
  return documentDetail(id);
}

function deleteDocumentRecord(d: DocumentRow) {
  const db = getDb();
  removeStored(d.storageKey);
  db.transaction((tx) => {
    tx.delete(chunks).where(eq(chunks.documentId, d.id)).run();
    tx.delete(documents).where(eq(documents.id, d.id)).run();
  });
}

export function deleteDocument(id: string) {
  const d = getDocument(id);
  deleteDocumentRecord(d);
  touchArea(d.areaId);
  return { deleted: true };
}
