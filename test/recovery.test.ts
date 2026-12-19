import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type {Report} from '../src/types.js'

test('a real kill during mutation testing resumes with no repeated completed experiment', {timeout:120000},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'alibi-recovery-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const args=['--import','tsx','src/cli.ts','--out',dir,'examples/bookings']
  const child=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe']})
  let output='',errors='',signalSent=false
  child.stdout.on('data',d=>{
    output+=d
    if(!signalSent && output.includes('bookings/discovery/M002')){
      signalSent=child.kill('SIGKILL')
    }
  })
  child.stderr.on('data',d=>{errors+=d})
  const [_,signal]=await once(child,'close')
  assert.equal(signal,'SIGKILL',errors)
  const run=()=>spawnSync(process.execPath,args,{encoding:'utf8',timeout:50000})
  const second=run()
  assert.equal(second.status,0,second.stderr)
  assert.doesNotMatch(second.stdout,/bookings\/discovery\/M00[12]/)
  assert.match(second.stdout,/bookings\/discovery\/M008/)
  const report:Report=JSON.parse(readFileSync(join(dir,'report.json'),'utf8'))
  assert.equal(report.resumed,1)
  assert.ok(report.audits[0].discovery.improved>=report.audits[0].discovery.baseline)
  const events=readFileSync(join(dir,'events.jsonl'),'utf8')
  const final=run()
  assert.equal(final.status,0,final.stderr)
  assert.equal(readFileSync(join(dir,'events.jsonl'),'utf8'),events)
  const changed=spawnSync(process.execPath,[...args,'--budget','2'],{encoding:'utf8'})
  assert.notEqual(changed.status,0)
  assert.match(changed.stderr,/Inputs or engine changed/)
})

test('the settlement drill proves unique experiments and refuses to overwrite a run', {timeout:120000}, t=>{
  mkdirSync('runs',{recursive:true})
  const dir=mkdtempSync('runs/recovery-')
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const run=()=>spawnSync(process.execPath,['scripts/drill.mjs',join(dir,'trial')],{
    encoding:'utf8', timeout:90000,
  })
  const first=run()
  assert.equal(first.status,0,first.stderr)
  assert.match(first.stdout,/No duplicate completion/)
  const second=run()
  assert.notEqual(second.status,0)
  assert.match(second.stderr,/Choose a new output folder/)
})
