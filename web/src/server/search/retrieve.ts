import { getDb } from "../db/client";

export type Hit = {
  chunkId: number;
  documentId: string;
  documentName: string;
  pageNo: number;
  body: string;
  score: number;
};

export type RetrieveInput = {
  areaId: string;
  question: string;
  /** restrict to these documents (must belong to the area) */
  documentIds?: string[];
  /** restrict to these chunks, e.g. the sources of the active topic */
  chunkIds?: number[];
  limit?: number;
};

const STOP = new Set(
  (
    "was wie wo wer wann warum weit erklare erklar zeige zusammenfassung fasse sind ist sein der die das dem den des ein eine einer eines einem auf aus bei mit von vom zum zur zu im in an am und oder nicht kein keine bitte mir mich ich du dir dich es er sie wir ihr bedeuten bedeutet heisst heißt erkläre erklär erklaere welche welcher welches viele viel gibt kann können koennen muss soll steht stehen genau etwa noch schon " +
    "what how where who when why far are is be the a an on of in at to and or not please me i you it does do mean means much many which can could should there this that with from for " +
    "que quoi comment combien est sont le la les un une des du de sur au aux et ou pas moi je tu il elle nous vous signifie signifient veut dire quel quelle quels quelles avec pour dans"
  )
    .split(" ")
    .map((w) => w.normalize("NFD").replace(/\p{Diacritic}/gu, "")),
);

/** Checked demo glossary for cross-language queries (spec page 9). */
const GLOSSARY: string[][] = [
  ["massstab", "scale", "echelle"],
  ["karte", "map", "carte"],
  ["wanderkarte", "hiking", "trail", "randonnee"],
  ["übersichtskarte", "overview", "ensemble"],
  ["entfernung", "distance", "strecke"],
  ["meter", "metres", "meters", "metern"],
  ["zentimeter", "centimeter", "centimetre", "centimetres"],
  ["inch", "inches", "zoll", "pouce", "pouces"],
  ["feet", "fuss", "pieds"],
  ["miles", "mile", "meilen"],
  ["natur", "nature", "terrain"],
  ["rechnen", "calculate", "calculer", "rechnest"],
];

function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function queryTerms(question: string): string[] {
  const raw = fold(question)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length >= 3 && !STOP.has(t));
  const terms = new Set<string>(raw);
  for (const t of raw) {
    for (const group of GLOSSARY) {
      const g = group.map(fold);
      if (g.some((x) => t === x || (t.length >= 4 && (t.startsWith(x) || x.startsWith(t))))) g.forEach((x) => terms.add(x));
    }
  }
  return [...terms].slice(0, 24);
}

/** FTS5 query from individually quoted terms; values are passed as SQL parameters. */
export function ftsQuery(terms: string[]): string | null {
  const quoted = terms.filter((t) => t.length >= 3).map((t) => `"${t.replace(/"/g, '""')}"`);
  return quoted.length ? quoted.join(" OR ") : null;
}

/**
 * retrieveContext: searches only the active area, ready documents and confirmed
 * (selected) pages. Returns at most five hits ordered by bm25 (ascending).
 */
export function retrieveContext(input: RetrieveInput): Hit[] {
  const match = ftsQuery(queryTerms(input.question));
  if (!match) return [];
  const limit = Math.min(input.limit ?? 5, 5);
  const db = getDb().$client;
  const params: unknown[] = [match, input.areaId];
  let extra = "";
  if (input.documentIds) {
    extra += " AND d.id IN (SELECT value FROM json_each(?))";
    params.push(JSON.stringify(input.documentIds));
  }
  if (input.chunkIds) {
    extra += " AND c.id IN (SELECT value FROM json_each(?))";
    params.push(JSON.stringify(input.chunkIds));
  }
  params.push(limit);
  const rows = db
    .prepare(
      `SELECT c.id AS chunkId, c.document_id AS documentId, d.original_name AS documentName, c.page_no AS pageNo,
              c.body AS body, bm25(chunks_fts) AS score
         FROM chunks_fts
         JOIN chunks c ON c.id = chunks_fts.rowid
         JOIN documents d ON d.id = c.document_id
         JOIN areas a ON a.id = d.area_id
         JOIN pages p ON p.document_id = c.document_id AND p.page_no = c.page_no
        WHERE chunks_fts MATCH ?
          AND d.area_id = ? AND a.state = 'active' AND d.state = 'ready' AND p.selected = 1${extra}
        ORDER BY score ASC, c.id ASC
        LIMIT ?`,
    )
    .all(...params) as Hit[];
  return rows;
}

/** Selected chunks of an area (used when a passage is needed without a query). */
export function selectedChunks(areaId: string, opts: { documentIds?: string[]; chunkIds?: number[] } = {}): Hit[] {
  const db = getDb().$client;
  const params: unknown[] = [areaId];
  let extra = "";
  if (opts.documentIds) {
    extra += " AND d.id IN (SELECT value FROM json_each(?))";
    params.push(JSON.stringify(opts.documentIds));
  }
  if (opts.chunkIds) {
    extra += " AND c.id IN (SELECT value FROM json_each(?))";
    params.push(JSON.stringify(opts.chunkIds));
  }
  return db
    .prepare(
      `SELECT c.id AS chunkId, c.document_id AS documentId, d.original_name AS documentName, c.page_no AS pageNo, c.body AS body, 0 AS score
         FROM chunks c JOIN documents d ON d.id = c.document_id JOIN areas a ON a.id = d.area_id
         JOIN pages p ON p.document_id = c.document_id AND p.page_no = c.page_no
        WHERE d.area_id = ? AND a.state = 'active' AND d.state = 'ready' AND p.selected = 1${extra}
        ORDER BY d.created_at, c.page_no, c.ordinal LIMIT 200`,
    )
    .all(...params) as Hit[];
}

/** Which query terms appear in at least one hit (trigram-insensitive substring check). */
export function uncoveredTerms(question: string, hits: Hit[]): string[] {
  const text = fold(hits.map((h) => h.body).join(" "));
  const raw = fold(question)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length >= 4 && !STOP.has(t) && !/^\d+$/.test(t));
  return raw.filter((t) => {
    if (text.includes(t)) return false;
    // allow glossary translations
    const group = GLOSSARY.find((g) => g.map(fold).some((x) => t === x || t.startsWith(x) || x.startsWith(t)));
    return !(group && group.map(fold).some((x) => text.includes(x)));
  });
}
