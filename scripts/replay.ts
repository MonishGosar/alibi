import { childPath, runDirectory, targetDirectory } from './paths.js'
// Independent executable proof: git apply the actual patches, test against
// the pristine file, then require assertion failures against injected faults.
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {holdouts} from '../src/lab.js'
import {load} from '../src/audit.js'
import {mutate} from '../src/mutations.js'
import {json} from '../src/ledger.js'
import type {Report} from '../src/types.js'

const dir=runDirectory(process.argv[2])
const report:Report=JSON.parse(readFileSync(childPath(dir,'report.json'),'utf8'))
const follow=process.env.ALIBI_FOLLOWUP==='yes'
const output=follow?childPath(dir,'followup'):dir
const log=[]
for(const audit of report.audits){
  const t=load(targetDirectory(audit.name,process.argv[3]))
  assert.equal(t.digest,audit.digest,'Source changed')
  const temp=mkdtempSync(join(tmpdir(),'alibi-replay-'))
  try{
    const run=(cmd:string,args:string[])=>spawnSync(cmd,args,{
      cwd:temp,timeout:10000,encoding:'utf8',env:{PATH:process.env.PATH},
    })
    const apply=run('/usr/bin/git',['apply',childPath(output,t.name,'tests.patch')])
    assert.equal(apply.status,0,apply.stderr)
    const test=(source:string)=>{
      writeFileSync(join(temp,'subject.mjs'),source)
      return run(process.execPath,['--permission','--allow-fs-read='+temp,'alibi.test.mjs'])
    }
    const control=test(t.source)
    assert.equal(control.status,0,control.stderr+control.stdout)
    const proof=[]
    for(const m of holdouts(JSON.parse(t.file('hidden.json')),t.source,mutate(t.source))){
      const result=test(m.source)
      assert.ok(result.status===0||result.status===1,'abnormal termination')
      if(result.status===1)assert.match(result.stdout,/ERR_ASSERTION/,result.stdout+result.stderr)
      const finding=audit.holdoutFindings.find(f=>f.id===m.id)!
      if(follow && finding.status==='survived') {
        const changes=JSON.parse(readFileSync(childPath(output,'changes.json'),'utf8'))
        const missed=changes.find((c:{target:string})=>c.target===t.name).unresolved.includes(m.id)
        assert.equal(result.status===1,!missed)
      }else if(finding.status!=='baseline') assert.equal(result.status===1,finding.status==='caught',t.name+' '+m.id)
      proof.push({id:m.id,name:m.name,assertionFailed:result.status===1})
    }
    log.push({target:t.name,pristine:'pass',results:proof})
    console.log(t.name,'pristine passed, replayed',proof.length,'faults')
  }finally{rmSync(temp,{recursive:true,force:true})}
}
json(childPath(output,'replay.json'),log)
