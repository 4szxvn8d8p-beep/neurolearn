import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { useTempData } from "../helpers/env";
import { createArea, deleteArea, getArea, listAreas, updateArea } from "@/server/services/areas";
import { AreaCreate } from "@/server/validation";
import { healthCheck } from "@/server/db/client";

let env: ReturnType<typeof useTempData>;
beforeEach(() => (env = useTempData()));
afterEach(() => env.cleanup());

describe("areas (Auftrag 03)", () => {
  it("checks foreign keys and FTS5 at start", () => {
    expect(healthCheck()).toEqual({ db: true, fts: true, foreignKeys: true });
  });

  it("creates, reads, renames and deletes; the name survives a restart", () => {
    const a = createArea(AreaCreate.parse({ title: "Geografieprüfung", kind: "exam", examAt: "2027-01-15" }));
    expect(listAreas().map((x) => x.title)).toEqual(["Geografieprüfung"]);
    updateArea(a.id, { title: "Geografie – Karten" });
    env.restart();
    expect(getArea(a.id).title).toBe("Geografie – Karten");
    expect(new Date(getArea(a.id).examAt!).toISOString().slice(0, 10)).toBe("2027-01-15");
    deleteArea(a.id);
    expect(listAreas()).toHaveLength(0);
  });

  it("an empty title yields a field error", () => {
    const r = AreaCreate.safeParse({ title: "   ", kind: "subject" });
    expect(r.success).toBe(false);
    const err = r.error as ZodError;
    expect(err.issues[0].path).toEqual(["title"]);
    expect(err.issues[0].message).toBe("error.title_required");
  });

  it("rejects unknown kinds", () => {
    expect(AreaCreate.safeParse({ title: "X", kind: "class" }).success).toBe(false);
  });
});
