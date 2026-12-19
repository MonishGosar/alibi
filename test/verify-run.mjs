import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { childPath, runDirectory } from '../scripts/paths.ts';

const dir = runDirectory(process.argv[2]);

const read = (root, ...parts) => JSON.parse(readFileSync(childPath(root, ...parts), 'utf8'));
const reportJson = read(dir, 'report.json');
const replayJson = read(dir, 'replay.json');
const examplesDir = 'examples';
const exampleSubdirs = readdirSync(examplesDir, {withFileTypes: true})
  .filter(item => item.isDirectory()).map(item => item.name);
const auditNames = reportJson.audits.map(audit => audit.name);
assert.deepEqual(new Set(auditNames), new Set(exampleSubdirs));
assert.equal(auditNames.length, exampleSubdirs.length);
assert.equal(replayJson.length, auditNames.length);

let total = 0;
for (const audit of reportJson.audits) {
  const auditName = audit.name;
  const faults = read(examplesDir, auditName, 'hidden.json');
  const faultCount = faults.length;
  assert.ok(faultCount > 0);
  assert.equal(audit.holdout.invalid, 0);
  assert.equal(audit.holdout.total, faultCount);
  assert.equal(audit.holdout.improved, faultCount, auditName);
  assert.equal(audit.generated.length, 6, 'demo budget per target');

  const replayTargets = replayJson.filter(item => item.target === auditName);
  assert.equal(replayTargets.length, 1);
  const [{pristine, results}] = replayTargets;
  assert.equal(pristine, 'pass');
  assert.deepEqual(results.map(row => row.name), faults.map(fault => fault.name));
  assert.equal(new Set(results.map(row => row.id)).size, faultCount);
  for (const result of results) {
    assert.equal(result.assertionFailed, true, auditName + '/' + result.id);
  }
  total += results.length;
}
console.log('Frozen patches caught all', total, 'faults before follow-up.');
