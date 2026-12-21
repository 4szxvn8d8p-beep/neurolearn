import { describe, expect, it } from "vitest";
import { de } from "@/i18n/de";
import { en } from "@/i18n/en";
import { fr } from "@/i18n/fr";
import { translate, lookup } from "@/i18n";
import { JUNIOR } from "@/i18n/junior";

function keys(o: unknown, p = ""): string[] {
  if (typeof o === "string" || Array.isArray(o)) return [p];
  return Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => keys(v, p ? `${p}.${k}` : k));
}

describe("translations", () => {
  it("EN and FR provide exactly the German keys (no missing translations)", () => {
    const base = keys(de).sort();
    expect(keys(en).sort()).toEqual(base);
    expect(keys(fr).sort()).toEqual(base);
  });
  it("uses Swiss spelling without ß in German", () => {
    expect(JSON.stringify(de)).not.toContain("ß");
  });
  it("keeps placeholders consistent across languages", () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
    const flat = (o: unknown, p = ""): Array<[string, string]> =>
      typeof o === "string" ? [[p, o]] : Array.isArray(o) ? [] : Object.entries(o as object).flatMap(([k, v]) => flat(v, p ? `${p}.${k}` : k));
    const deMap = new Map(flat(de));
    for (const [k, v] of [...flat(en), ...flat(fr)]) expect(ph(v), k).toBe(ph(deMap.get(k)!));
  });
  it("spec language test for the same key", () => {
    expect(translate("de", "common.openSource")).toBe("Quelle öffnen");
    expect(translate("en", "common.openSource")).toBe("Open source document");
    expect(translate("fr", "common.openSource")).toBe("Ouvrir la source");
  });
});

describe("plural forms", () => {
  it("picks singular and plural per language", () => {
    expect(translate("de", "areas.documents", { n: 1 })).toBe("1 Dokument");
    expect(translate("de", "areas.documents", { n: 3 })).toBe("3 Dokumente");
    expect(translate("en", "areas.documents", { n: 0 })).toBe("0 documents");
    expect(translate("fr", "areas.documents", { n: 0 })).toBe("0 document");
    expect(translate("fr", "areas.documents", { n: 2 })).toBe("2 documents");
  });
});

describe("simpler wording for the youngest age band", () => {
  const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
  it("only overrides existing keys and keeps their placeholders", () => {
    for (const [loc, msgs] of Object.entries(JUNIOR)) {
      for (const [k, v] of Object.entries(msgs)) {
        const base = lookup({ de, en, fr }[loc as "de"], k);
        expect(typeof base, `${loc}:${k}`).toBe("string");
        expect(ph(v!), `${loc}:${k}`).toBe(ph(base as string));
      }
    }
  });
  it("all languages simplify the same keys, German without ß", () => {
    const de = Object.keys(JUNIOR.de).sort();
    expect(Object.keys(JUNIOR.en).sort()).toEqual(de);
    expect(Object.keys(JUNIOR.fr).sort()).toEqual(de);
    expect(JSON.stringify(JUNIOR.de)).not.toContain("ß");
  });
  it("is used only with the junior variant", () => {
    expect(translate("de", "test.ready")).toBe("Ich habe es mir eingeprägt");
    expect(translate("de", "test.ready", undefined, "junior")).toBe("Fertig, ich hab’s mir gemerkt!");
    expect(translate("de", "common.openSource", undefined, "junior")).toBe("Quelle öffnen");
  });
});
