import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AUDIO_CUES } from "@/domain/learning/audio-cues";
import { NETWORK_IDS } from "@/domain/learning";
import { placeCard, TOUR_STEPS } from "@/domain/tour";
import { pickVoice } from "@/lib/speech";
import { lookup, MESSAGES, translate, type Locale } from "@/i18n";

const LOCALES: Locale[] = ["de", "en", "fr"];

describe("recordings of the profile test", () => {
  it("exist for every world and language, with six rising times", () => {
    for (const id of NETWORK_IDS)
      for (const l of LOCALES) {
        expect(fs.statSync(path.resolve(`public/audio/test/${id}-${l}.mp3`)).size, `${id}-${l}`).toBeGreaterThan(20_000);
        const c = AUDIO_CUES[id][l];
        expect(c).toHaveLength(6);
        expect([...c].sort((a, b) => a - b)).toEqual(c);
        // the captions split the text into the two spoken sentences
        expect(translate(l, `network.${id}`).split(/(?<=\.)\s+/)).toHaveLength(2);
      }
  });
});

describe("voice for learning units", () => {
  const v = (lang: string, localService: boolean, isDefault = false) => ({ lang, localService, default: isDefault });
  it("never uses a voice that sends the text to a server", () => {
    expect(pickVoice([v("en-US", false, true)], "en")).toBeNull();
    expect(pickVoice([v("en-US", false, true), v("en_GB", true)], "en")?.lang).toBe("en_GB");
  });
  it("prefers the home region and never takes another language", () => {
    expect(pickVoice([v("en-GB", true), v("en-US", true)], "en")?.lang).toBe("en-US");
    expect(pickVoice([v("en-US", true)], "fr")).toBeNull();
    expect(pickVoice([], "de")).toBeNull();
  });
});

describe("tour", () => {
  it("has a title and a text for every step in every language", () => {
    for (const l of LOCALES) for (const s of TOUR_STEPS) for (const k of ["title", "text"]) expect(typeof lookup(MESSAGES[l], `tour.steps.${s.key}.${k}`), `${l} ${s.key}`).toBe("string");
  });
  it("keeps the card inside the window: below, above, or at the bottom edge", () => {
    const card = { width: 400, height: 240 };
    const view = { width: 1280, height: 800 };
    expect(placeCard({ top: 100, left: 600, width: 100, height: 50 }, card, view)).toEqual({ top: 166, left: 450 });
    expect(placeCard({ top: 700, left: 1200, width: 60, height: 60 }, card, view)).toEqual({ top: 444, left: 868 });
    const phone = { width: 375, height: 667 };
    const p = placeCard({ top: 40, left: 10, width: 355, height: 600 }, { width: 351, height: 260 }, phone);
    expect(p.top + 260).toBeLessThanOrEqual(667 - 12);
    expect(p.left).toBe(12);
  });
});
