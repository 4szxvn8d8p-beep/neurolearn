import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createHash as shimHash } from "../../sw/shims/crypto";
import * as shimPath from "../../sw/shims/path";
import * as shimFs from "../../sw/shims/fs";
import { paramsFromPath } from "@/lib/route-params";

describe("browser version shims", () => {
  it("SHA-256 matches node:crypto (upload dedupe)", () => {
    for (const len of [0, 1, 55, 56, 63, 64, 65, 1000, 70_000]) {
      const data = new Uint8Array(len).map((_, i) => (i * 31 + 7) & 0xff);
      expect(shimHash("sha256").update(data).digest("hex")).toBe(createHash("sha256").update(data).digest("hex"));
    }
    expect(shimHash("sha256").update("abc").digest("hex")).toBe(createHash("sha256").update("abc").digest("hex"));
  });

  it("path resolves against /app like the server's cwd", () => {
    expect(shimPath.resolve("./data/app")).toBe("/app/data/app");
    expect(shimPath.resolve("drizzle/migrations")).toBe("/app/drizzle/migrations");
    expect(shimPath.join("/app/data", "uploads", "x.pdf")).toBe("/app/data/uploads/x.pdf");
    expect(shimPath.join("/a/b", "../c")).toBe("/a/c");
  });

  it("fs keeps files, folders, renames and deletes", () => {
    shimFs.mkdirSync("/t/tmp", { recursive: true });
    shimFs.writeFileSync("/t/tmp/a.part", new Uint8Array([1, 2, 3]));
    expect(shimFs.existsSync("/t/tmp")).toBe(true);
    shimFs.renameSync("/t/tmp/a.part", "/t/uploads/a.pdf");
    expect(shimFs.existsSync("/t/tmp/a.part")).toBe(false);
    expect([...(shimFs.readFileSync("/t/uploads/a.pdf") as Uint8Array)]).toEqual([1, 2, 3]);
    expect(shimFs.readdirSync("/t")).toEqual(expect.arrayContaining(["tmp", "uploads"]));
    shimFs.rmSync("/t", { recursive: true, force: true });
    expect(shimFs.existsSync("/t/uploads/a.pdf")).toBe(false);
    expect(() => shimFs.readFileSync("/t/uploads/a.pdf")).toThrow(/ENOENT/);
  });

  it("reads dynamic route ids from the address (static export shells)", () => {
    expect(paramsFromPath("/neurolearn/areas/abc-1")).toEqual({ id: "abc-1" });
    expect(paramsFromPath("/neurolearn/areas/abc/documents/d9")).toEqual({ id: "abc", docId: "d9" });
    expect(paramsFromPath("/learn/s1")).toEqual({ sessionId: "s1" });
    expect(paramsFromPath("/areas")).toEqual({});
  });
});
