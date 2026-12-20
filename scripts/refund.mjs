import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { run } from 'node:test'

const root = 'runs/night-20261219'
const inputs = root + '/inputs/chargeback-mixed'
const live = root + '/work/chargeback-mixed/live/chargeback-mixed'
const archive = path => execFileSync('/usr/bin/unzip', ['-p', 'evidence/night-shift/evidence.zip', path], {
  encoding: 'utf8', timeout: 10000
})

const source = archive(inputs + '/subject.mjs')
const edits = JSON.parse(archive(inputs + '/hidden.json'))
const edit = edits.find(row => row.name === 'Early standard deadline')
assert.equal(source.split(edit.from).length, 2, 'Expected one matching deadline')
const { generated } = JSON.parse(archive(live + '/frozen.json'))
const baseline = readFileSync(inputs + '/baseline.json', 'utf8')
const patch = readFileSync(live + '/tests.patch', 'utf8')
assert.equal(baseline, archive(inputs + '/baseline.json'), 'The original assertions changed')
assert.equal(patch, archive(live + '/tests.patch'), 'The recorded test patch changed')

// Keep the original assertions and the saved patch in separate test files.
const baselineTests = `
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { solve } from './subject.mjs'
import rows from './baseline.json' with { type: 'json' }
for (const { name, input, expected } of rows) {
  test(name, () => assert.deepStrictEqual(solve(input), expected))
}
`

async function replay(directory, name) {
  const failures = []
  let passed = 0
  const events = run({
    files: [join(directory, name)], isolation: 'process', timeout: 10000,
    execArgv: ['--permission', '--allow-fs-read=' + directory]
  })
  for await (const { type, data } of events) {
    if (type === 'test:pass') {
      assert.ok(!data.skip && !data.todo, 'Every saved test must run')
      passed++
    }
    if (type === 'test:fail') {
      const assertion = data.details.error.cause
      assert.equal(assertion?.code, 'ERR_ASSERTION', 'A test crashed before reaching its assertion')
      failures.push({ index: data.testNumber - 1, actual: assertion.actual, expected: assertion.expected })
    }
  }
  return { passed, failures }
}

async function checkVersion(directory, code) {
  writeFileSync(join(directory, 'subject.mjs'), code)
  const original = await replay(directory, 'baseline.test.mjs')
  assert.equal(original.passed, JSON.parse(baseline).length, 'Original tests must pass on both versions')
  const added = await replay(directory, 'alibi.test.mjs')
  assert.equal(added.passed + added.failures.length, generated.length, 'Incomplete patch replay')
  return { original, added }
}

function display(label, { original, added }) {
  const ratio = result => result.passed + '/' + (result.passed + result.failures.length)
  console.log(label.padEnd(21) + ratio(original).padEnd(18) + ratio(added))
}

const work = mkdtempSync(join(tmpdir(), 'alibi-refund-'))
try {
  writeFileSync(join(work, 'baseline.json'), baseline)
  writeFileSync(join(work, 'baseline.test.mjs'), baselineTests)
  execFileSync('/usr/bin/git', ['apply', '-'], { input: patch, cwd: work, timeout: 10000 })
  const before = await checkVersion(work, source)
  const after = await checkVersion(work, source.replace(edit.from, edit.to))
  assert.equal(before.added.failures.length, 0, 'Patch failed on the original source')
  assert.equal(after.added.failures.length, 1, 'Expected exactly one regression')
  const [failure] = after.added.failures
  const { input, expected } = generated[failure.index]
  assert.equal(failure.expected, expected)
  assert.equal(input.extended, false)
  const deadline = value => value.split(':').at(-1)
  assert.equal(input.days, Number(deadline(edit.from)))
  console.log('                  Original tests    ALIBI tests')
  display(deadline(edit.from) + '-day window', before)
  display(deadline(edit.to) + '-day window', after)
  console.log(`\nDay ${input.days} refund — expected ${expected}, got ${failure.actual}`)
} finally {
  rmSync(work, { recursive: true, force: true })
}
