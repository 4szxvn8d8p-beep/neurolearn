/**
 * Small-talk intents for Neo's chat, recognised without a model (DE/EN/FR).
 * Used when no model is ready, so Neo still answers greetings and simple questions.
 */
export type SmalltalkIntent = "greeting" | "thanks" | "how_are_you" | "who" | "help" | "bye" | "joke";
/** Questions about the learner's own state: answered from real data, never by the model. */
export type StatusIntent = "today" | "reviews" | "progress" | "week" | "exams" | "start_format" | "upload" | "date";
export type NeoIntent = SmalltalkIntent | StatusIntent | "other";

export const STATUS_INTENTS: readonly StatusIntent[] = ["today", "reviews", "progress", "week", "exams", "start_format", "upload", "date"];
export const isStatusIntent = (i: NeoIntent): i is StatusIntent => (STATUS_INTENTS as readonly string[]).includes(i);

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s?]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const RULES: Array<[NeoIntent, RegExp]> = [
  // own learning state first, so "Hallo, was steht heute an?" is about today
  ["date", /\b(welche[rs]? (tag|datum|wochentag)|der wievielte|wie spat|wie spaet|wieviel uhr|wie viel uhr|what day|what date|what time|which day|quel jour|quelle date|quelle heure)\b/],
  ["reviews", /\b(wiederhol\w*|repetition\w*|reviews?|revision\w*|reviser|faellig|fallig|due)\b/],
  ["exams", /\b(pruefung\w*|prufung\w*|test am|exam\w*|next (test|quiz)|quiz(zes)?|midterms?|finals|examen\w*|controle\w*)\b/],
  ["week", /\b(wochenziel|wochen ?ziel|weekly goal|week goal|objectif (de la )?semaine|lerntage?|streak)\b/],
  ["progress", /\b(punkte|punkten|xp|level|stufe|abzeichen|badges?|points?|niveau|fortschritt\w*|progress|progres)\b/],
  ["start_format", /\b(startformat|start format|format de depart|lerntyp|learning type|type d apprentissage|welches format)\b/],
  ["upload", /\b(hochlad\w*|hoch ?laden|upload\w*|unterlagen (hinzu|rein)|material (hinzu|rein)|importer|televerser|ajouter (un )?document)\b/],
  [
    "today",
    /\b(steht\w* (heute |jetzt |als nachstes |als naechstes )?an|heute (an|dran|machen|lernen|tun|vor)|was (soll|kann|muss) ich (heute |jetzt )?(machen|lernen|tun)|was mach(e)? ich (heute|jetzt)|was ist (heute |jetzt )?dran|nachste[rn]? schritt|naechste[rn]? schritt|tagesplan|plan fur heute|plan fuer heute|what s (up )?(for )?today|what should i (do|learn|study)|whats next|what s next|next step|today s plan|plan for today|quoi (faire )?aujourd hui|qu est ce que je (dois|peux) (faire|apprendre)|prochaine etape|programme du jour)\b/,
  ],
  ["how_are_you", /\b(wie geht( ?s| es)( dir)?|how are you|how s it going|hows it going|ca va|comment (ca|tu) va)\b/],
  ["who", /\b(wer bist du|was bist du|who are you|what are you|qui es tu|t es qui)\b/],
  ["help", /\b(was kannst du|hilfe|hilf mir|wie funktioniert|what can you do|help|aide|que sais tu faire|comment ca marche)\b/],
  ["joke", /\b(witz|joke|blague)\b/],
  ["thanks", /\b(danke|merci|thanks|thank you|thx)\b/],
  ["bye", /\b(tschuss|tschau|ciao|bye|goodbye|au revoir|bis bald|salut a plus)\b/],
  ["greeting", /^(hallo|hello|hi|hey|hoi|gruezi|gruessech|servus|moin|guten (morgen|tag|abend)|bonjour|salut|coucou|yo)\b/],
];

const PERSONAL_ONLY = new Set<NeoIntent>(["reviews", "exams", "progress"]);
const PERSONAL = /\b(ich|mein\w*|mir|mich|wir|i|my|me|am i|je|j|mes|mon|ma|moi)\b/;

export function detectIntent(text: string): NeoIntent {
  const t = fold(text);
  if (!t) return "other";
  for (const [intent, re] of RULES) {
    if (!re.test(t)) continue;
    // "Punkte", "Prüfung", "Level" can be course content: only about the learner when it is personal
    if (PERSONAL_ONLY.has(intent) && !PERSONAL.test(t) && !/\b(faellig|fallig|due)\b/.test(t)) continue;
    return intent;
  }
  return "other";
}

/** Which part of the app a path belongs to (for context and tips). */
export type NeoPage = "home" | "areas" | "area" | "doc" | "learn" | "test" | "profile" | "settings" | "welcome";

export function pageOf(path: string): NeoPage {
  if (path.startsWith("/learn")) return "learn";
  if (path.startsWith("/profile/test")) return "test";
  if (path.startsWith("/profile")) return "profile";
  if (path.startsWith("/settings")) return "settings";
  if (path.startsWith("/welcome")) return "welcome";
  if (/^\/areas\/[^/]+\/documents\//.test(path)) return "doc";
  if (/^\/areas\/[^/]+/.test(path)) return "area";
  if (path.startsWith("/areas")) return "areas";
  return "home";
}

/** Area id from an area or document path, if any. */
export function areaIdOf(path: string): string | null {
  return /^\/areas\/([0-9a-f-]{36})(?:\/|$|\?)/i.exec(path)?.[1] ?? null;
}
