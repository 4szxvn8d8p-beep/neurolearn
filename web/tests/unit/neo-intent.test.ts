import { describe, expect, it } from "vitest";
import { detectIntent, pageOf, areaIdOf } from "@/domain/neo/intent";

describe("Neo small-talk intents", () => {
  it.each([
    ["Hallo", "greeting"],
    ["hey neo!", "greeting"],
    ["Grüezi", "greeting"],
    ["Bonjour", "greeting"],
    ["Wie geht's dir?", "how_are_you"],
    ["ça va ?", "how_are_you"],
    ["Wer bist du eigentlich", "who"],
    ["Was kannst du?", "help"],
    ["what can you do", "help"],
    ["Danke dir!", "thanks"],
    ["merci", "thanks"],
    ["Tschüss", "bye"],
    ["Erzähl mir einen Witz", "joke"],
  ])("%s → %s", (text, intent) => expect(detectIntent(text)).toBe(intent));

  it.each([
    ["Was steht heute an?", "today"],
    ["was steht an", "today"],
    ["Hallo, was steht heute an?", "today"],
    ["was soll ich heute lernen", "today"],
    ["Was mache ich jetzt?", "today"],
    ["was ist heute dran", "today"],
    ["Was ist mein nächster Schritt?", "today"],
    ["What should I do today?", "today"],
    ["qu'est-ce que je dois faire aujourd'hui", "today"],
    ["Welche Wiederholungen sind fällig?", "reviews"],
    ["Was muss ich wiederholen?", "reviews"],
    ["Wie viele Punkte habe ich?", "progress"],
    ["welches level bin ich", "progress"],
    ["Wie steht es um mein Wochenziel?", "week"],
    ["Wann ist meine Prüfung?", "exams"],
    ["Was ist mein Startformat?", "start_format"],
    ["Bin ich ein visueller Lerntyp?", "start_format"],
    ["Wie kann ich ein PDF hochladen?", "upload"],
    ["Welcher Tag ist heute?", "date"],
    ["wie spät ist es", "date"],
  ])("%s → %s", (text, intent) => expect(detectIntent(text)).toBe(intent));

  it("subject words alone are not about the learner", () => {
    expect(detectIntent("Welche Punkte liegen auf der Geraden?")).toBe("other");
    expect(detectIntent("Was steht im PDF über den Massstab?")).toBe("other");
    expect(detectIntent("Wie lange dauert die Prüfung der Hypothese?")).toBe("other");
  });

  it("leaves content questions to the model or the documents", () => {
    expect(detectIntent("Was bedeutet der Massstab 1:25000?")).toBe("other");
    expect(detectIntent("")).toBe("other");
    // greeting only at the start, so a question that mentions "hi" is not small talk
    expect(detectIntent("Was heisst hi auf Deutsch")).toBe("other");
  });

  it("knows the page and the area of a path", () => {
    const id = "3f1c2b8e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
    expect(pageOf("/learn/abc")).toBe("learn");
    expect(pageOf(`/areas/${id}`)).toBe("area");
    expect(pageOf(`/areas/${id}/documents/x`)).toBe("doc");
    expect(pageOf("/profile/test")).toBe("test");
    expect(areaIdOf(`/areas/${id}/documents/x`)).toBe(id);
    expect(areaIdOf("/areas")).toBeNull();
  });
});
