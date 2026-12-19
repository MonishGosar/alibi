// Reuse the measured discovery matrix to stress the selector without rerunning
// the interpreter. Keep the baseline fixed and rotate every candidate to first.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { select } from '../src/lab.ts'
import { childPath, runDirectory } from '../scripts/paths.ts'

const dir = runDirectory(process.argv[2])
const { audits } = JSON.parse(readFileSync(childPath(dir, 'report.json'), 'utf8'))
const db = new DatabaseSync(childPath(dir, 'ledger.sqlite'), {readOnly: true})
const query = db.prepare('SELECT data FROM results WHERE key = ?')
const read = key => JSON.parse(query.get(key).data)

function rotate({name, baselineCount: base}) {
  const {checks, chosen, trials} = read(name + '/freeze')
  const edges = read(name + '/edges')
  const anonymous = checks.map(check => ({...check, name: 'unnamed'}))
  const size = checks.length - base
  const budget = chosen.length
  assert.deepEqual(select(trials, anonymous, base, budget, edges), chosen)
  return Array.from({length: size}, (_, offset) => {
    const order = checks.map((_, i) => i < base ? i : base + (i - base + offset) % size)
    const inverse = []
    order.forEach((i, j) => { inverse[i] = j })
    const rows = trials.map(row => ({...row, failed: row.failed.map(i => inverse[i])}))
    const picks = select(rows, order.map(i => anonymous[i]), base, budget, order.map(i => edges[i]))
    return picks.map(i => order[i])
  })
}

try {
  const selections = audits.map(rotate)
  audits.forEach(({name, holdoutFindings}, index) => {
    for (const {id} of holdoutFindings) {
      const {failed} = read(name + '/holdout/' + id)
      for (const picks of selections[index]) {
        assert.ok(picks.some(i => failed.includes(i)), name + '/' + id + ' lost after reordering')
      }
    }
    console.log(name, 'kept full detection across', selections[index].length, 'rotations')
  })
} finally {
  db.close()
}
