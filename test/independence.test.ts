import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { load, stages } from '../src/audit.js'
import { Ledger } from '../src/ledger.js'
import type { Audit } from '../src/types.js'

test('a separate retry scheduler freezes its tests before evaluation data is available', async t => {
  const fixture = JSON.parse(readFileSync('test/fixtures/retry.json', 'utf8'))
  const dir = mkdtempSync(join(tmpdir(), 'alibi-retry-'))
  const db = new Ledger(join(dir, 'run'))
  t.after(() => {
    db.close()
    rmSync(dir, {recursive:true, force:true})
  })
  for (const key of ['subject', 'oracle', 'validate']) {
    writeFileSync(join(dir, key+'.mjs'), fixture[key])
  }
  for (const key of ['baseline', 'cases']) {
    writeFileSync(join(dir,key+'.json'), JSON.stringify(fixture[key]))
  }
  writeFileSync(join(dir,'contract.md'), 'Use capped exponential backoff unless paused.')
  writeFileSync(join(dir,'hidden.json'), '[]')
  const target = load(dir)
  const read = target.file
  let revealed = false
  target.file = key => {
    assert.ok(revealed, 'evaluation data requested before tests were frozen')
    return read(key)
  }
  const tasks = stages(target, {builder:'local', budget:6, rounds:1}, db)
  for (const stage of tasks.slice(0,-1)) await stage.run()
  const patch = join(db.dir,target.name,'tests.patch')
  const before = readFileSync(patch)
  assert.ok(db.required(target.name+'/freeze'))
  writeFileSync(join(dir,'hidden.json'), JSON.stringify(fixture.hidden))
  revealed = true
  await tasks.at(-1)!.run()
  const result = db.required<Audit>(target.name+'/audit')
  assert.deepEqual(readFileSync(patch), before)
  assert.equal(result.holdout.total, fixture.hidden.length)
  assert.equal(result.holdout.invalid, 0)
  assert.equal(result.generated.length, 6)
  assert.ok(result.holdout.improved > result.holdout.single)
})
