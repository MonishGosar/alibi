import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { mutate } from '../src/mutations.ts'

test('edits individual syntax nodes with stable IDs and one-based lines', () => {
  const source = `import x from "module"
// 🙂 >= false 123
export const solve = a => [a >= 2 && a !== 3, true, "ok"]`
  const mutants = mutate(source)
  assert.deepEqual(mutants, mutate(source))
  assert.equal(new Set(mutants.map(m => m.id)).size, mutants.length)
  assert.equal(new Set(mutants.map(m => m.source)).size, mutants.length)
  for (const m of mutants) {
    assert.notEqual(m.source, source)
    assert.equal(m.line, 3)
    const lines = source.split('\n')
    lines[2] = lines[2].replace(m.from, m.to)
    assert.equal(m.source, lines.join('\n'))
  }
  for (const [from, to] of [['>=', '>'], ['&&', '||'], ['!==', '==='],
                            ['2', '3'], ['true', 'false'], ['"ok"', '""']]) {
    assert.ok(mutants.some(m => m.from === from && m.to === to), from)
  }
})

test('targets chains, keys, arithmetic, conditions and order with valid module syntax', () => {
  const mutants = mutate(`
    export function solve(xs, map, x, y) {
      if (map.has(x)) return [x+-y, x-+y]
      return xs.filter(n => !n).sort((a, b) => a - b).reverse()
    }`)
  for (const name of ['Drop filter', 'Drop sort', 'Drop reverse', 'Invert condition',
                      'Reverse array order', 'Use constant has key', 'Remove negation',
                      'Replace + with -', 'Replace - with +']) {
    assert.ok(mutants.some(m => m.name === name), name)
  }
  for (const m of mutants) {
    const check = spawnSync(process.execPath, ['--input-type=module', '--check'], {
      input: m.source, encoding: 'utf8',
    })
    assert.equal(check.status, 0, check.stderr)
  }
})

test('preserves module specifiers, directives and loop controls', () => {
  assert.deepEqual(mutate(`
    "use strict"
    export { f } from "file"
    for (let i = 0; i < 3; i += 1) f(i)
    while (n > 0) n -= 1
    import("other")
  `), [])
})
