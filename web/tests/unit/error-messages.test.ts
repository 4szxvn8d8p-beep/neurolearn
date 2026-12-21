import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { de } from "@/i18n/de";
import { en } from "@/i18n/en";
import { fr } from "@/i18n/fr";

/** Every error code the server can send must have a message in every language. */
function serverErrorCodes(): string[] {
  const codes = new Set<string>();
  const walk = (dir: string) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) walk(p);
      else if (p.endsWith(".ts")) {
        const src = fs.readFileSync(p, "utf8");
        for (const m of src.matchAll(/(?:new AppError|notFound|new AIError)\("([a-z_]+)"/g)) codes.add(m[1]);
      }
    }
  };
  walk(path.resolve(__dirname, "../../src/server"));
  return [...codes].sort();
}

describe("error messages", () => {
  const codes = serverErrorCodes();
  it("finds the server error codes", () => expect(codes.length).toBeGreaterThan(30));
  for (const [name, msgs] of Object.entries({ de, en, fr })) {
    it(`${name} has a message for every code`, () => {
      const missing = codes.filter((c) => !(c in (msgs.error as Record<string, string>)));
      expect(missing).toEqual([]);
    });
  }
});
