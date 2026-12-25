/**
 * Fill-in tasks from the learner's own material, without a language model.
 *
 * A complete sentence of the document is shown with one missing term; the wrong
 * options are other terms from the same material. Nothing is invented: sentence and
 * answer stand literally in the source. What the rules cannot know is whether a wrong
 * option would also make sense, so the tasks start as drafts and can be removed.
 * Pure and deterministic: the same passages always give the same tasks.
 */
export type ClozePassage = { chunkId: number; text: string };

export type ClozeDraft = {
  chunkId: number;
  /** the sentence with BLANK in place of the term */
  prompt: string;
  options: string[];
  answerIndex: number;
  /** the complete sentence, literally from the source */
  quote: string;
};

export const BLANK = "_____";
const OPTIONS = 4;

const STOP = new Set(
  (
    // English function words and words that say little about the topic
    "about above after again against almost along also although always among another around because been before being below between both called came cannot come comes could does doing done down during each either else enough even every example examples few find first form forms found from gets give given gives good great have having here however into itself just keep kept kind kinds know known large last later least less like likely little long made make makes making many means might more most much must near need needs never next often once only order other others over part parts people place places rather really same second several shall should show shows side since small some something sometimes still such take takes than that their them then there these they thing things this those though three through time times together toward towards under until upon used uses using usually various very want well were what when where whether which while whole will with within without work works would year years your page chapter figure table different important certain main called become becomes helps help happens happen includes include contains contain " +
    // German
    "aber alle allem allen aller alles also andere anderen anderer anderes auch beim beide beiden beispiel bereits besonders bevor bleibt dabei dadurch daher damit danach dann daraus darum davon dazu deren dessen diese diesem diesen dieser dieses doch dort durch eine einem einen einer eines einige einigen etwa etwas ganz gegen genau gibt haben hatte hier immer ihre ihrem ihren ihrer jede jedem jeden jeder jedes jedoch kann können keine keinen lange machen macht manche mehr mehrere meist meisten muss müssen nach nicht noch nur oben oder ohne schon sehr sein seine seinem seinen seiner seit sich sind sogar solche soll sollte sondern sowie teil teile über unter viel viele vielen vom von vor wann warum weil welche welcher welches wenn werden wird wurde wurden wie wieder wir zeigt zum zur zwei zwischen heisst nennt seite kapitel abbildung tabelle jahr jahre " +
    // French
    "ainsi alors après aucun aussi autre autres avant avec avoir beaucoup bien cela celle celles celui cette ceux chaque chez comme comment contre dans depuis deux donc dont elle elles encore entre être exemple faire fait font grand grande ici jamais leur leurs lors lorsque mais même mêmes moins notre nous parce partie pendant petit petite peut peuvent plus plusieurs pour pourquoi quand quel quelle quelles quels sans selon sera sont sous souvent sur tous tout toute toutes très trois une utilise vers votre vous page chapitre figure tableau année années appelle"
  ).split(/\s+/),
);

/** Sentences that start like this usually need the sentence before them. */
const DEPENDENT = /^(it|they|this|these|those|he|she|such|here|there|then|er|sie|es|dies|diese|dieser|dieses|dabei|dadurch|damit|il|elle|ils|elles|ce|cela|ces|cette|cet)\b/i;
const ABBREVIATION = /(?:^|[\s(])(?:Dr|Mr|Mrs|Ms|Prof|St|No|Nr|Fig|Abb|vs|etc|ca|bzw|bspw|usw|resp|approx|e\.g|i\.e|z\.\s?B|d\.\s?h|p\.\s?ex|U\.S|\p{Lu})\.$/u;
const TERM_ENDING = /(tion|sion|ment|ity|ism|sis|ence|ance|logy|graphy|ture|cy|ium|gen|cule|phere|tät|heit|keit|schaft|ung|nis|eur|euse|té)s?$/i;
const WEAK_ENDING = /(ly|ing|ed|ment dit)$/i;
const DEFINED_AFTER = /^\s+(?:is|are|was|were|means|describes|refers|consists|ist|sind|bedeutet|bezeichnet|besteht|est|sont|désigne|signifie)\b/i;
const DEFINED_BEFORE = /\b(?:called|known as|named|heisst|heissen|genannt|appelée?s?|nommée?s?)\s+(?:(?:the|an?|der|die|das|ein|eine|le|la|les|un|une)\s+)?$/i;
const ARTICLE_BEFORE = /(?:^|\s)(?:the|an?|of|der|die|das|den|dem|des|ein|eine|einen|le|la|les|un|une|du|de la)\s+$|[ld]['’]$/i;

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
/** Rough stem: enough to treat "cell"/"cells" as the same term. */
const stem = (s: string) => fold(s).replace(/(?:es|en|er|s|e|n)$/, "");
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** FNV-1a, for a stable but mixed order of the options. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Complete sentences of a passage. PDF lines are joined, headings and list marks separate. */
export function sentencesOf(text: string): string[] {
  const blocks: string[] = [];
  let open = "";
  const lines = text.split(/\n+/).map((l) => l.replace(/\s+/g, " ").trim());
  lines.forEach((raw, i) => {
    const bullet = /^(?:[•◦▪‣*–-]|\d+[.)])\s+/.test(raw);
    const line = raw.replace(/^(?:[•◦▪‣*–-]|\d+[.)])\s+/, "");
    if (bullet && open) {
      blocks.push(open);
      open = "";
    }
    open = open ? `${open} ${line}` : line;
    const next = lines[i + 1] ?? "";
    const heading = !/[.!?:;,]$/.test(line) && line.length < 45 && /^[\p{Lu}\d•*–-]/u.test(next);
    if (!next || heading) {
      blocks.push(open);
      open = "";
    }
  });
  const out: string[] = [];
  for (const b of blocks) {
    let start = 0;
    for (const m of b.matchAll(/[.!?]["”»)]?\s+(?=[\p{Lu}\d"“«(])/gu)) {
      const end = m.index + m[0].trimEnd().length;
      if (ABBREVIATION.test(b.slice(start, end))) continue;
      out.push(b.slice(start, end).trim());
      start = m.index + m[0].length;
    }
    out.push(b.slice(start).trim());
  }
  return out;
}

function usable(s: string): boolean {
  const words = s.split(" ").length;
  return (
    words >= 6 &&
    words <= 34 &&
    s.length <= 260 &&
    /^[\p{Lu}"“«]/u.test(s) &&
    /[.!]["”»)]?$/.test(s) &&
    !/[?|=_]|\.{3}|…|https?:|www\.|@/.test(s) &&
    // a word split at the end of a PDF line
    !/\p{L}-\s\p{Ll}/u.test(s) &&
    (s.match(/\p{L}/gu)?.length ?? 0) / s.length > 0.65
  );
}

type Term = { word: string; key: string; at: number; score: number; name: boolean };
type Sentence = { chunkId: number; text: string; terms: Term[] };

function termsOf(sentence: string, german: boolean): Term[] {
  const all = [...sentence.matchAll(/\p{L}[\p{L}-]*\p{L}/gu)].map((m) => ({ word: m[0], at: m.index }));
  const count = new Map<string, number>();
  for (const w of all) count.set(stem(w.word), (count.get(stem(w.word)) ?? 0) + 1);
  return all.flatMap(({ word, at }) => {
    const first = at <= 1;
    const capital = /^\p{Lu}/u.test(word);
    if (word.length < 4 || STOP.has(word.toLowerCase()) || count.get(stem(word)) !== 1) return [];
    // German nouns are capitalised: only they are asked for
    if (german && !capital) return [];
    const before = sentence.slice(0, at);
    const after = sentence.slice(at + word.length);
    let score = 0;
    if (DEFINED_BEFORE.test(before)) score += 4;
    if (DEFINED_AFTER.test(after) && !/\b(?:of|from|von|de)\s+$/i.test(before)) score += 3;
    if (ARTICLE_BEFORE.test(before)) score += 1;
    if (TERM_ENDING.test(word)) score += 2;
    if (word.length >= 8) score += 1;
    if (!german && WEAK_ENDING.test(word)) score -= 3;
    if (!german && capital && !first) score += 1;
    return [{ word, key: stem(word), at, score, name: capital && !first && !german }];
  });
}

/** Creates up to `max` tasks. `skip` holds sentences that already have a task. */
export function clozeDrafts(passages: ClozePassage[], opts: { language: string; max?: number; skip?: string[] }): ClozeDraft[] {
  const max = opts.max ?? 8;
  const german = opts.language === "de";
  const seen = new Set<string>();
  const sentences: Sentence[] = [];
  for (const p of passages) {
    for (const text of sentencesOf(p.text)) {
      // passages of a page overlap: the same sentence counts once
      if (!usable(text) || seen.has(text)) continue;
      seen.add(text);
      sentences.push({ chunkId: p.chunkId, text, terms: termsOf(text, german) });
    }
  }

  // how often a term occurs, and its spelling inside a sentence
  const terms = new Map<string, { word: string; n: number; best: number; name: boolean }>();
  for (const s of sentences) {
    for (const t of s.terms) {
      const known = terms.get(t.key);
      const inner = t.at > 1;
      terms.set(t.key, {
        word: inner || !known ? t.word : known.word,
        n: (known?.n ?? 0) + 1,
        best: Math.max(known?.best ?? -9, t.score),
        name: (known?.name ?? false) || t.name,
      });
    }
  }
  const value = (t: Term) => t.score + Math.min(3, (terms.get(t.key)?.n ?? 1) - 1);

  const skip = new Set((opts.skip ?? []).map(fold));
  const ranked = sentences
    .filter((s) => !skip.has(fold(s.text)))
    .map((s) => {
      const best = [...s.terms].sort((a, b) => value(b) - value(a) || a.at - b.at)[0];
      return best ? { s, best, rank: value(best) - (DEPENDENT.test(s.text) ? 3 : 0) } : null;
    })
    .filter((x) => x !== null)
    .filter((x) => x.rank >= 1)
    .sort((a, b) => b.rank - a.rank);

  const out: ClozeDraft[] = [];
  const asked = new Map<string, number>();
  for (const { s, best } of ranked) {
    if (out.length >= max) break;
    if ((asked.get(best.key) ?? 0) >= 2) continue;
    const inSentence = new Set([...s.text.matchAll(/\p{L}+/gu)].map((m) => stem(m[0])));
    const plural = /s$/i.test(best.word);
    const distractors = [...terms.entries()]
      .filter(([key, t]) => !inSentence.has(key) && t.name === best.name && t.best >= 0 && key.slice(0, 5) !== best.key.slice(0, 5))
      .map(([key, t]) => ({
        word: t.word,
        fit: (/s$/i.test(t.word) === plural ? 2 : 0) + (key.slice(-3) === best.key.slice(-3) ? 1 : 0) + Math.min(2, t.best) - Math.abs(t.word.length - best.word.length) / 4,
      }))
      .sort((a, b) => b.fit - a.fit || hash(s.text + a.word) - hash(s.text + b.word))
      .slice(0, OPTIONS - 1)
      .map((d) => d.word);
    if (distractors.length < OPTIONS - 1) continue;
    const start = best.at <= 1;
    const show = (w: string) => (start ? upper(w) : !german && !best.name && /^\p{Lu}\p{Ll}/u.test(w) ? w.toLowerCase() : w);
    const options = [best.word, ...distractors.map(show)].sort((a, b) => hash(s.text + a) - hash(s.text + b));
    if (new Set(options.map(fold)).size !== OPTIONS) continue;
    const before = s.text.slice(0, best.at).replace(/(^|\s)([Aa])n?\s+$/, "$1$2/$2n ").replace("A/An ", "A/an ");
    out.push({
      chunkId: s.chunkId,
      // "a" or "an" would give the answer away
      prompt: `${opts.language === "en" ? before : s.text.slice(0, best.at)}${BLANK}${s.text.slice(best.at + best.word.length)}`,
      options,
      answerIndex: options.indexOf(best.word),
      quote: s.text,
    });
    asked.set(best.key, (asked.get(best.key) ?? 0) + 1);
  }
  return out;
}
