import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { runWorkflow } from '../src/omega.js'

async function scratch(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), 'alibi-omega-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

test('Omega rethrows stage errors, retries only unfinished work and skips completed runs', async t => {
  const dir = await scratch(t)
  const calls: string[] = []
  const failure = new Error('deliberate failure')
  const stages = ['prepare', 'audit', 'report'].map(name => ({
    name,
    async run() {
      calls.push(name)
      if (calls.length === 2) throw failure
    },
  }))
  await assert.rejects(runWorkflow(dir, 'a', stages), error => error === failure)
  assert.deepEqual(calls, ['prepare', 'audit'])
  await runWorkflow(dir, 'a', stages)
  await runWorkflow(dir, 'a', stages)
  assert.deepEqual(calls, ['prepare', 'audit', 'audit', 'report'])
  await assert.rejects(runWorkflow(dir, 'a', stages.toReversed()), /graph changed/i)
  await runWorkflow(dir, 'b', stages)
  assert.deepEqual(calls.slice(4), ['prepare', 'audit', 'report'])
})

test('a process exit during a tool resumes from the previous Omega checkpoint', async t => {
  const dir = await scratch(t)
  const child = spawnSync(process.execPath, [
    '--import', 'tsx', '--input-type=module', '-e', `
      import { runWorkflow } from '${new URL('../src/omega.ts', import.meta.url).href}'
      await runWorkflow(process.argv[1], 'crash', [
        { name: 'prepare', async run() {} },
        { name: 'audit', async run() { process.exit(37) } },
      ])
    `, dir,
  ], { encoding: 'utf8', timeout: 20_000 })
  assert.equal(child.status, 37, child.stderr)
  const snapshot = JSON.parse(await readFile(join(dir, 'omega-crash.json'), 'utf8'))
  assert.equal(snapshot.phase, 'after_superstep')
  assert.deepEqual(snapshot.nextNodeIds, ['stage_2'])
  let resumed = false
  await runWorkflow(dir, 'crash', [
    { name: 'prepare', async run() { assert.fail('replayed completed work') } },
    { name: 'audit', async run() { resumed = true } },
  ])
  assert.ok(resumed)
})

test('a journaled success survives a lost checkpoint write', async t => {
  const dir = await scratch(t)
  const path = join(dir, 'omega-gap.json')
  let previous = ''
  let calls = 0
  const stages = [{
    name: 'audit',
    async run() {
      previous = await readFile(path, 'utf8')
      calls++
    },
  }]
  await runWorkflow(dir, 'gap', stages)
  // Simulate a crash after Omega journals success and before the atomic rename.
  await writeFile(path, previous)
  await runWorkflow(dir, 'gap', stages)
  assert.equal(calls, 1)
  assert.equal(JSON.parse(await readFile(path, 'utf8')).phase, 'finished')
})
