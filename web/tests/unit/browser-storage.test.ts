import { beforeEach, describe, expect, it, vi } from "vitest";

const idb = vi.hoisted(() => ({ store: new Map<string, unknown>(), fail: false, during: null as null | (() => void) }));
vi.mock("../../sw/idb", () => ({
  idbGetAll: async () => [...idb.store].map(([key, value]) => ({ key, value })),
  idbApply: async (_s: string, put: Array<[string, unknown]>, del: string[]) => {
    idb.during?.();
    await Promise.resolve();
    if (idb.fail) throw new DOMException("full", "QuotaExceededError");
    for (const k of del) idb.store.delete(k);
    for (const [k, v] of put) idb.store.set(k, v);
  },
}));

import * as fs from "../../sw/shims/fs";
import { packBackup, unpackBackup } from "../../sw/backup";

describe("saving in the browser version", () => {
  beforeEach(async () => {
    idb.fail = false;
    idb.during = null;
    fs.rmSync("/d", { recursive: true, force: true });
    await fs.flushPersisted();
    idb.store.clear();
  });

  it("tries again after a failed write", async () => {
    fs.writeFileSync("/d/a", "one");
    idb.fail = true;
    await expect(fs.flushPersisted()).rejects.toThrow();
    idb.fail = false;
    await fs.flushPersisted();
    expect(new TextDecoder().decode(idb.store.get("/d/a") as Uint8Array)).toBe("one");
  });
  it("tries deletions again after a failure", async () => {
    fs.writeFileSync("/d/a", "one");
    await fs.flushPersisted();
    fs.rmSync("/d/a");
    idb.fail = true;
    await expect(fs.flushPersisted()).rejects.toThrow();
    idb.fail = false;
    await fs.flushPersisted();
    expect(idb.store.has("/d/a")).toBe(false);
  });
  it("keeps a change that arrives while saving", async () => {
    fs.writeFileSync("/d/a", "one");
    idb.during = () => {
      idb.during = null;
      fs.writeFileSync("/d/a", "two");
    };
    await fs.flushPersisted();
    await fs.flushPersisted();
    expect(new TextDecoder().decode(idb.store.get("/d/a") as Uint8Array)).toBe("two");
  });
});

describe("backup file", () => {
  const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const files = [
    { path: "db", bytes: new Uint8Array([1, 2, 3]) },
    { path: `uploads/${id}.pdf`, bytes: new Uint8Array([4, 5]) },
  ];
  it("comes back unchanged", () => expect(unpackBackup(packBackup(files))).toEqual(files));
  it("rejects other, cut off or extended files", () => {
    const good = packBackup(files);
    expect(unpackBackup(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(unpackBackup(good.slice(0, -1))).toBeNull();
    expect(unpackBackup(new Uint8Array([...good, 0]))).toBeNull();
    expect(unpackBackup(good.slice(0, 30))).toBeNull();
  });
  it("rejects foreign paths and files without a database", () => {
    expect(unpackBackup(packBackup([files[0], { path: "../../app/drizzle/x.sql", bytes: new Uint8Array(1) }]))).toBeNull();
    expect(unpackBackup(packBackup([files[0], files[0]]))).toBeNull();
    expect(unpackBackup(packBackup([files[1]]))).toBeNull();
  });
});
