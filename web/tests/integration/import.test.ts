import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fixtureBytes, useTempData } from "../helpers/env";
import { makePdf } from "../helpers/pdf";
import { createArea } from "@/server/services/areas";
import { documentDetail, importPdf, listDocuments } from "@/server/services/documents";
import { AppError } from "@/server/errors";

let env: ReturnType<typeof useTempData>;
beforeEach(() => (env = useTempData()));
afterEach(() => env.cleanup());

const area = () => createArea({ title: "Geo", kind: "subject", description: null, examAt: null });

async function code(p: Promise<unknown>) {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof AppError ? `${e.status}:${e.code}` : String(e);
  }
}

describe("PDF import (Auftrag 05)", () => {
  it("Massstab.pdf yields two separate pages with physical page numbers", async () => {
    const a = area();
    const { document, duplicate } = await importPdf(a.id, { name: "Massstab.pdf", bytes: fixtureBytes() });
    expect(duplicate).toBe(false);
    expect(document.state).toBe("ready");
    expect(document.pageCount).toBe(2);
    const d = documentDetail(document.id);
    expect(d.pages.map((p) => p.pageNo)).toEqual([1, 2]);
    expect(d.pages[0].text).toContain("250 Metern");
    expect(d.pages[0].text).not.toContain("entspricht 500 Metern");
    expect(d.pages[1].text).toContain("500 Metern");
    expect(d.pages[0].heading).toBe("Wanderkarte");
    expect(d.pages[1].heading).toBe("Übersichtskarte");
    // stored under an internal id, outside public/
    const files = fs.readdirSync(path.join(env.dir, "uploads"));
    expect(files).toHaveLength(1);
    expect(files[0]).not.toContain("Massstab");
  });

  it("scan without text, duplicate and too large file give distinct messages", async () => {
    const a = area();
    const scan = await makePdf([null, null]);
    expect(await code(importPdf(a.id, { name: "scan.pdf", bytes: scan }))).toBe("422:no_text");
    await importPdf(a.id, { name: "Massstab.pdf", bytes: fixtureBytes() });
    const dup = await importPdf(a.id, { name: "Kopie.pdf", bytes: fixtureBytes() });
    expect(dup.duplicate).toBe(true);
    process.env.MAX_UPLOAD_MB = "0.01";
    expect(await code(importPdf(a.id, { name: "gross.pdf", bytes: fixtureBytes() }))).toBe("413:too_large");
    delete process.env.MAX_UPLOAD_MB;
    expect(await code(importPdf(a.id, { name: "notiz.txt", bytes: new TextEncoder().encode("hallo") }))).toBe("415:unsupported_type");
    expect(await code(importPdf(a.id, { name: "fake.pdf", bytes: new TextEncoder().encode("not a pdf at all") }))).toBe("415:unsupported_type");
  });

  it("failed imports leave no index entries or temp files", async () => {
    const a = area();
    await code(importPdf(a.id, { name: "scan.pdf", bytes: await makePdf([null]) }));
    const docs = listDocuments(a.id);
    expect(docs[0].state).toBe("failed");
    expect(docs[0].errorCode).toBe("no_text");
    const db = (await import("@/server/db/client")).getDb().$client;
    expect((db.prepare("select count(*) n from chunks").get() as { n: number }).n).toBe(0);
    expect(fs.readdirSync(path.join(env.dir, "tmp"))).toHaveLength(0);
    expect(fs.readdirSync(path.join(env.dir, "uploads"))).toHaveLength(0);
  });

  it("enforces the page limit", async () => {
    process.env.MAX_PAGES = "1";
    const a = area();
    expect(await code(importPdf(a.id, { name: "Massstab.pdf", bytes: fixtureBytes() }))).toBe("422:too_many_pages");
    delete process.env.MAX_PAGES;
  });

  it("marks pages without text and keeps others searchable", async () => {
    const a = area();
    const bytes = await makePdf(["Kapitel 1\nDie Alpen sind ein Hochgebirge in Europa mit vielen Gipfeln.", null]);
    const { document } = await importPdf(a.id, { name: "mix.pdf", bytes });
    const d = documentDetail(document.id);
    expect(d.pages[1].warning).toBe("no_text");
    expect(d.pages[1].selected).toBe(false);
    expect(d.warnings).toContain("page_no_text");
  });
});
