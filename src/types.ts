export type Probe = { name: string; input: unknown }
export type Check = Probe & { expected: unknown }
export interface Score {
  random?: number; total: number; baseline: number; single: number; improved: number; invalid: number
}
export interface Finding {
  id: string; name: string; line: number; from: string; to: string
  status: 'baseline' | 'caught' | 'survived' | 'invalid'
  witness?: Check
  actual?: unknown
}
export interface Audit {
  proposals?: Probe[]; accepted?: number; rejected?:number
  name: string; baselineCount: number; probeCount: number
  generated: Check[]; discovery: Score; holdout: Score; findings: Finding[]
  holdoutFindings: Finding[]; digest: string
}
export interface Report {
  revision?: string
  id: string; started: string; finished: string; elapsedMs: number
  builder: 'local' | 'tirion'; audits: Audit[]; resumed: number
  sonar: 'not configured' | 'passed' | 'failed'
}
