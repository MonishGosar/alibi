import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { childPath, runDirectory, targetDirectory } from '../scripts/paths.js'

test('run readers accept local runs and only the summary can reopen evidence', () => {
  assert.equal(runDirectory(), resolve('runs/demo'))
  assert.equal(runDirectory('runs/group/run-12'), resolve('runs/group/run-12'))
  for (const name of ['clean', 'crew', 'selector', 'tirion']) {
    const path = 'evidence/' + name
    assert.equal(runDirectory(path, true), resolve(path))
    assert.throws(() => runDirectory(path))
  }
  assert.equal(targetDirectory('shipping'), resolve('examples/shipping'))
  for (const path of ['runs', '/tmp', 'runs/', 'evidence/crew', 'runs/../test', 'runs/..', 'runs/--help',
    'runs/file:db?mode=rw', 'runs/a\\b', 'runs/a\0b', 'runs//test']) {
    assert.throws(() => runDirectory(path), Error, path)
  }
  assert.throws(() => runDirectory('evidence/other', true))
  assert.throws(() => runDirectory('evidence/clean/nested', true))
  assert.throws(() => targetDirectory('../outside'))
  assert.throws(() => targetDirectory('shipping', 'examples/..'))
})

test('a symlink cannot redirect an existing run file or its parent', t => {
  const dir = mkdtempSync(join(tmpdir(), 'alibi-paths-'))
  t.after(() => rmSync(dir, {recursive: true, force: true}))
  symlinkSync(tmpdir(), join(dir, 'outside'))
  symlinkSync('absent', join(dir, 'ledger.sqlite'))
  assert.throws(() => childPath(dir, 'outside', 'report.json'), /Symbolic/)
  assert.throws(() => childPath(dir, 'ledger.sqlite'), /Symbolic/)
  assert.equal(childPath(dir, 'new', 'report.json'), join(dir, 'new', 'report.json'))
})
