import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { verified } from '../src/lab.js'

function run(source: string, inputs: unknown[] = [1], fn = 'solve') {
  // These fixed fixtures test the worker protocol directly. Node disables
  // V8 recording in permission mode, which lab.test exercises separately.
  const worker = resolve('src/execute.mjs')
  const result = spawnSync(process.execPath, [worker], {
    input: JSON.stringify({source, inputs, fn}), encoding: 'utf8', timeout: 6000,
    env: {NODE_V8_COVERAGE: process.env.NODE_V8_COVERAGE},
  })
  assert.equal(result.status, 0, result.stderr)
  return JSON.parse(result.stdout)
}

test('worker handles inputs as JSON and resets module state for every call', () => {
  const source = 'let n=0; export function solve(x){ return {n: ++n, x} }'
  const value = '"); throw Error("unexpected")'
  assert.deepEqual(run(source, [value, null]), {
    results: [{value: {n: 1, x: value}}, {value: {n: 1, x: null}}],
  })
})

test('the candidate receives no Node file, process or network access', () => {
  const source = 'export function solve(){ return [typeof process, typeof require, typeof fetch] }'
  assert.deepEqual(verified(source, [0], 'solve'), [['undefined', 'undefined', 'undefined']])
})

test('worker rejects imports, unexpected exports and stalled code as invalid mutations', () => {
  assert.match(run('import "node:fs"; export function solve(){}').invalid, /could not load module/)
  assert.match(run('export const solve = 2').invalid, /Missing export/)
  assert.match(run('export function solve(){}', [1], 'other').invalid, /entry point/)
  assert.match(run('export function solve(){while (true) {}}').invalid, /timed out/)
  assert.match(run('while(true){}; export function solve(){}').invalid, /interrupted/)
})

test('per-input errors are bounded and do not hide later successes', () => {
  const {results} = run(`export function solve(x) {
    if (x === 0) return
    if (x === 1) return Promise.resolve(x)
    if (x === 2) return "a".repeat(64001)
    if (x === 3) throw new Error("b".repeat(300))
    return x
  }`, [0, 1, 2, 3, 4])
  assert.match(results[0].error, /sync JSON/)
  assert.match(results[1].error, /sync JSON/)
  assert.equal(results[2].error, 'Oversize result')
  assert.equal(results[3].error.length, 180)
  assert.deepEqual(results[4], {value: 4})
  assert.throws(() => verified('export function valid(){}', [0], 'valid'), /failed at input 0/)
  assert.throws(() => verified('?!', [0], 'valid'), /valid:/)
})
