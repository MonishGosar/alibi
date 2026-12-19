import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { load, stages } from '../src/audit.js'
import { Ledger } from '../src/ledger.js'
import { ask, parseProbe } from '../src/tirion.js'
import type { Probe } from '../src/types.js'

test('the Tirion adapter validates suggestions and resumes without new model calls', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'alibi-proposals-'))
  const path = process.env.PATH
  const db = new Ledger(dir)
  t.after(() => {
    db.close()
    process.env.PATH = path
    rmSync(dir, {recursive: true, force: true})
  })
  const target = load('examples/bookings')
  const input = {request: {room: 'Red', start: 700, end: 701}, bookings: []}
  const response = JSON.stringify({name: 'One minute', input, expected: 'untrusted'})
  // A local stand-in checks the real process arguments without calling a provider.
  const fake = join(dir, 'tirion')
  writeFileSync(fake, `#!/bin/sh
[ "$2" = ask ] && [ "$7" = --deny-tool ] && [ "$8" = '*' ] || exit 1
shift 8
[ "$1" = --max-model-requests ] && [ "$2" = 1 ] || exit 1
printf '%s' '${response}'
`, {mode: 0o700})
  process.env.PATH = dir
  const [design] = stages(target, {budget: 1, builder: 'tirion', rounds: 2}, db)
  await design.run()
  const accepted = {name: 'Tirion · One minute', input}
  assert.deepEqual(db.required('bookings/teams/0/accepted'), accepted)
  assert.ok(db.get('bookings/teams/1/rejected'))
  const pool = db.required<Probe[]>('bookings/probes')
  assert.deepEqual(pool.filter(item => item.name.startsWith('Tirion')), [accepted])
  writeFileSync(fake, '#!/bin/sh\nexit 1\n')
  await assert.rejects(ask('offline'), /Tirion call failed/)
  await design.run()
  assert.deepEqual(db.required('bookings/probes'), pool)
})

test('model parsing rejects invalid JSON, blank labels and oversized output', () => {
  assert.equal(parseProbe('{bad}'), undefined)
  assert.equal(parseProbe('{"name":" ","input":0}'), undefined)
  assert.equal(parseProbe('{' + 'a'.repeat(12000) + '}'), undefined)
  assert.deepEqual(parseProbe('<think>{}</think>{"name":"x","input":0}'), {name: 'Tirion · x', input: 0})
})
