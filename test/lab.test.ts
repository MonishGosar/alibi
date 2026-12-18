import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { checkReference, execute, experiment, holdouts, score, select } from '../src/lab.js'
import { parseProbe } from '../src/tirion.js'
import { testFile } from '../src/audit.js'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const original='export function solve(x){return x*2}'
const oracle='export function expected(x){return x+x}'
const validator='export function valid(x){return Number.isInteger(x)}'
const baseline=[{name:'zero',input:0,expected:0}]
const checks=[...baseline,{name:'one',input:1,expected:2},{name:'negative',input:-1,expected:-2}]
const mutants=holdouts([{name:'identity',from:'x*2',to:'x'},{name:'absolute',from:'x*2',to:'Math.abs(x)*2'}],original,[])
test('independent oracle rejects wrong originals, invalid probes, and false baselines',()=>{
  assert.throws(()=>checkReference(mutants[0].source,oracle,validator,baseline,checks.slice(1)),/Original fails/)
  assert.throws(()=>checkReference(original,oracle,validator,baseline,[{name:'invalid',input:'3'}]),/Invalid probe/)
  assert.throws(()=>checkReference(original,oracle,validator,[{...baseline[0],expected:1}],[]),/Baseline disagrees/)
})
test('one selected input exposes two defects and beats the same-size first probe',()=>{
  const trials=mutants.map(m=>experiment(m,checks))
  const chosen=select(trials,checks,1,1)
  assert.deepEqual(chosen,[2])
  const report=score(trials,1,chosen,checks)
  assert.deepEqual(report.score,{random:1.5,total:2,baseline:0,single:1,improved:2,invalid:0})
  assert.deepEqual(report.findings[0].witness,checks[2])
})
test('identical holdouts are rejected and invalid mutations do not earn credit',()=>{
  assert.throws(()=>holdouts([mutants[0]],original,mutants),/Duplicated/)
  const trial=experiment({...mutants[0],source:'?!'},checks)
  assert.equal(score([trial],1,[1],checks).score.total,0)
  assert.ok('invalid' in execute('export function solve(x){while(true){}}',[0]))
})
test('input side effects and globals cannot leak from one probe to another',()=>{
  const shared={count:0}
  const result=execute('export function solve(x){globalThis.hit=(globalThis.hit??0)+1;return ++x.count+globalThis.hit}',[shared,shared])
  assert.deepEqual(result,{results:[{value:2},{value:2}]})
})
test('model output is parsed as data and generated tests use independent assertions',t=>{
  assert.equal(parseProbe('return eval("1")'),undefined)
  assert.equal(parseProbe('{"foo":1}'),undefined)
  assert.equal(parseProbe('{"name":"ok","input":0}')?.input,0)
  const path=mkdtempSync(join(tmpdir(),'alibi-code-'))
  t.after(()=>rmSync(path,{recursive:true,force:true}))
  writeFileSync(join(path,'alibi.test.mjs'),testFile([{...checks[1],name:"'\nthrow Error()"}]))
  for(const [source,status] of [[original,0],[mutants[0].source,1]] as const){
    writeFileSync(join(path,'subject.mjs'),source)
    const result=spawnSync(process.execPath,['--test','alibi.test.mjs'],{cwd:path,env:{}})
    assert.equal(result.status,status,result.stderr.toString())
  }
})
