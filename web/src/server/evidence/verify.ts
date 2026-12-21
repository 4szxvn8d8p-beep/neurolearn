import type { Hit } from "../search/retrieve";

export type ProposedEvidence = { chunkId: number; quote: string };

export type VerifiedEvidence = {
  chunkId: number;
  quote: string;
  documentId: string;
  documentName: string;
  pageNo: number;
};

export function normalizeWs(s: string): string {
  return s
    .replace(/[\u00a0\u202f\u2009]/g, " ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

export type VerifyResult = { ok: true; evidence: VerifiedEvidence[] } | { ok: false; reason: "unknown_chunk" | "quote_mismatch" | "empty" };

/**
 * Every returned ID must be one of the hits of THIS request, and every quote must
 * occur in that chunk after uniform whitespace normalisation. A single invented
 * ID or quote blocks the whole output (spec page 9, Auftrag 08).
 * Page and file name are resolved from the database rows, never from the model.
 */
export function verifyEvidence(proposed: ProposedEvidence[], hits: Hit[]): VerifyResult {
  if (!proposed.length) return { ok: false, reason: "empty" };
  const byId = new Map(hits.map((h) => [h.chunkId, h]));
  const out: VerifiedEvidence[] = [];
  for (const p of proposed) {
    const hit = byId.get(p.chunkId);
    if (!hit) return { ok: false, reason: "unknown_chunk" };
    const q = normalizeWs(p.quote);
    if (q.length < 8 || !normalizeWs(hit.body).includes(q)) return { ok: false, reason: "quote_mismatch" };
    out.push({ chunkId: hit.chunkId, quote: q, documentId: hit.documentId, documentName: hit.documentName, pageNo: hit.pageNo });
  }
  return { ok: true, evidence: out };
}

/** Best sentence in a chunk for a list of query terms (used for literal excerpts). */
export function bestSentence(body: string, terms: string[]): string {
  const sentences = body
    .split(/\n+/)
    .flatMap((line) => normalizeWs(line).split(/(?<=[.!?])\s+/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);
  if (!sentences.length) return normalizeWs(body).slice(0, 240);
  const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  let best = sentences[0];
  let bestScore = -1;
  for (const s of sentences) {
    const f = fold(s);
    const score = terms.reduce((acc, t) => acc + (f.includes(t) ? 1 : 0), 0);
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best.slice(0, 400);
}
