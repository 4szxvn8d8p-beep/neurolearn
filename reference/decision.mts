// Pure reference logic. Only the server constructs observations and marks valid pairs.
export type Format = 'text' | 'diagram' | 'practice'
export type Round = {
  kind: 'now' | 'review'
  correct: number
  total: number
  stage: 0 | 1 | 2
  confidentError: boolean // wrong on first attempt AND confidence >=4/5
  assisted: boolean       // includes premature solution reveal
}
export function decide(r: Round) {
  if (!Number.isInteger(r.total) || r.total < 1 || !Number.isInteger(r.correct)
      || r.correct < 0 || r.correct > r.total || ![0,1,2].includes(r.stage)
      || !['now','review'].includes(r.kind)
      || typeof r.confidentError !== 'boolean' || typeof r.assisted !== 'boolean'
      || (r.confidentError && r.correct === r.total)) throw new RangeError('bad_round')
  const score = r.correct / r.total
  const action = r.assisted ? 'retry_unaided'
    : r.confidentError ? 'contrast'
    : score < .5 ? 'simplify'
    : score < .8 ? 'switch_format' : 'transfer'
  const advance = r.kind === 'review' && action === 'transfer'
  const stage = advance ? Math.min(2,r.stage + 1) : 0
  return { action, stage, afterDays: [1,3,7][stage] }
}
export type Observation = {
  topic: string
  level: string
  format: Format
  session: string
  retained: number
  eligible: boolean // one independent unassisted review per session, 24–48 h
}
export function preferred(rows: Observation[], topic: string, level: string): Format | null {
  const seen = new Set<string>()
  const groups = new Map<Format, number[]>()
  for (const r of rows) {
    if (!r.eligible || r.topic !== topic || r.level !== level) continue
    if (!Number.isFinite(r.retained) || r.retained < 0 || r.retained > 1 ||
        seen.has(r.session) || !r.session || !['text','diagram','practice'].includes(r.format))
      throw new RangeError('bad_observation')
    seen.add(r.session)
    const scores = groups.get(r.format) ?? []
    scores.push(r.retained)
    groups.set(r.format, scores)
  }
  const ranked = [...groups].filter(([,v])=>v.length >= 3)
    .map(([format,v])=>({format,mean:v.reduce((a,b)=>a+b,0)/v.length}))
    .sort((a,b)=>b.mean-a.mean)
  if (ranked.length < 2 || ranked[0].mean - ranked[1].mean < .15 - 1e-10) return null
  return ranked[0].format
}
