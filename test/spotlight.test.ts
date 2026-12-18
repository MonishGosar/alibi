import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {spotlight} from '../scripts/spotlight.js'
import type {Report} from '../src/types.js'

const evidence=(name:string):Report=>JSON.parse(readFileSync(new URL('../evidence/'+name+'/report.json',import.meta.url),'utf8'))
test('the recorded settlement example must reproduce on both invoice orders',()=>{
  const report=evidence('crew')
  const html=spotlight(report)
  assert.equal(html.match(/\$60\.00/g)?.length,4)
  assert.match(html,/\$50\.00/)
  assert.match(html,/\$10\.00/)
  const row=report.audits.find(a=>a.name==='settlements')!.holdoutFindings.find(f=>f.id==='H005')!
  row.actual=[]
  assert.equal(spotlight(report),'')
})
test('the two recorded runs select identical tests, with different candidate counts',()=>{
  const clean=evidence('clean'), crew=evidence('crew')
  assert.equal(clean.builder,'local')
  assert.equal(crew.builder,'tirion')
  assert.equal(crew.audits.reduce((n,a)=>n+(a.accepted??0),0),1)
  for(const a of clean.audits){
    const b=crew.audits.find(b=>b.name===a.name)!
    assert.deepEqual(a.generated,b.generated)
    assert.equal(a.holdout.improved,b.holdout.improved)
  }
})
