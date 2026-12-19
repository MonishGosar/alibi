import { childPath, runDirectory, targetDirectory } from './paths.js'
// Once the evaluation has been published, give every missed fault a second
// chance at a regression test. This is remediation, never a fresh benchmark.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync } from 'node:fs'
import { publishTests,load } from '../src/audit.js'
import type { Report,Check } from '../src/types.js'
import type { Trial } from '../src/lab.js'
import { json } from '../src/ledger.js'
import { strict as assert } from 'node:assert'
const dir=runDirectory(process.argv[2])
const db=new DatabaseSync(childPath(dir,'ledger.sqlite'),{readOnly:true})
const report:Report=JSON.parse(readFileSync(childPath(dir,'report.json'),'utf8'))
const read=(key:string)=>JSON.parse(String(db.prepare('SELECT data FROM results WHERE key=?').get(key)?.data))
assert.equal(read('complete').id,report.id)
const result=[]
for(const audit of report.audits){
  const t=load(targetDirectory(audit.name,process.argv[3]))
  assert.equal(t.digest,audit.digest)
  const {checks,chosen}:{checks:Check[];chosen:number[]}=read(t.name+'/freeze')
  const tests=chosen.map(i=>checks[i])
  assert.deepEqual(tests,audit.generated)
  const unresolved=new Map<string,Trial>()
  for(const f of audit.holdoutFindings){
    if(f.status==='survived')unresolved.set(f.id,read(t.name+'/holdout/'+f.id))
  }
  const extra=[]
  while(unresolved.size){
    const ranked=checks.map((c,i)=>({i,c,solves:[...unresolved].filter(([,trial])=>trial.failed.includes(i)).map(([id])=>id)}))
    const best=ranked.sort((a,b)=>b.solves.length-a.solves.length || JSON.stringify(a.c.input).length-JSON.stringify(b.c.input).length)[0]
    if(!best.solves.length) break
    extra.push({test:best.c.name,solves:best.solves})
    tests.push(best.c)
    best.solves.forEach(id=>unresolved.delete(id))
  }
  const dest=childPath(dir,'followup',t.name)
  mkdirSync(dest,{recursive:true})
  publishTests(dest,tests,t.source)
  result.push({target:t.name,before:audit.generated.length,after:tests.length,extra,unresolved:[...unresolved.keys()]})
}
db.close()
json(childPath(dir,'followup','changes.json'),result)
console.log(JSON.stringify(result,null,2))
