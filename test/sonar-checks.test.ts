import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
import {githubGate,recordGate} from '../scripts/gate.js'
import {fromChecks} from '../scripts/sonar-checks.js'

const project='MonishGosar_alibi'
const revision='sample-revision'
const check={
  id:17,app:{id:12526},head_sha:revision,status:'completed',
  conclusion:'success',details_url:'https://sonarcloud.io/dashboard?id=MonishGosar_alibi&branch=main',
}

test('a matching Sonar check reports the exact main revision and check ID',()=>{
  assert.deepEqual(fromChecks([check],revision,project),{project,revision,check:check.id,status:'passed'})
  const failed={...check,id:check.id+1,conclusion:'failure'}
  assert.equal(fromChecks([check,failed],revision,project).status,'failed')
})

test('a newer uncomputed or in-progress scan supersedes a previous pass',()=>{
  for(const conclusion of ['neutral','cancelled','skipped',null]){
    assert.throws(()=>fromChecks([check,{...check,id:check.id+1,conclusion}],revision,project))
  }
  const running={...check,id:check.id+1,status:'in_progress'}
  assert.throws(()=>fromChecks([running,check],revision,project))
})

test('other apps, projects, branches and stale commits cannot prove a pass',()=>{
  assert.throws(()=>fromChecks([],revision,project))
  assert.throws(()=>fromChecks([check],'different',project))
  assert.throws(()=>fromChecks([check],revision,'another'))
  assert.throws(()=>fromChecks([{...check,app:{id:1}}],revision,project))
  const otherBranch=check.details_url.replace('branch=main','branch=develop')
  assert.throws(()=>fromChecks([{...check,details_url:otherBranch}],revision,project))
})

test('GitHub main checks use the public endpoint without credentials and fail closed',async()=>{
  const result=await githubGate(revision,async(url,init)=>{
    const endpoint=new URL(String(url))
    assert.equal(endpoint.origin,'https://api.github.com')
    assert.equal(endpoint.pathname,'/repos/MonishGosar/alibi/commits/main/check-runs')
    assert.equal(init?.headers,undefined)
    assert.equal(init?.redirect,'error')
    return Response.json({check_runs:[check]})
  })
  assert.equal(result.status,'passed')
  await assert.rejects(githubGate(revision,async()=>new Response(null,{status:403})),/HTTP 403/)
})

test('recorded evidence requires a clean matching revision and reflects both outcomes', async t => {
  mkdirSync('runs', {recursive:true})
  const dir=mkdtempSync('runs/gate-')
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'report.json')
  const report=JSON.parse(readFileSync('evidence/clean/report.json','utf8'))
  writeFileSync(file,JSON.stringify({...report,revision}))
  const read=()=>JSON.parse(readFileSync(file,'utf8'))
  const mock=async()=>Response.json({check_runs:[check]})
  await assert.rejects(recordGate(dir,undefined,true,mock),/local edits/)
  await assert.rejects(recordGate(dir,'older',true,mock),/Regenerate/)
  assert.equal(read().sonar,report.sonar)
  for(const conclusion of ['success','failure']){
    const request=async()=>Response.json({check_runs:[{...check,conclusion}]})
    const proof=await recordGate(dir,revision,true,request)
    assert.equal(proof.status,conclusion==='success'?'passed':'failed')
    assert.equal(read().sonar,proof.status)
    assert.deepEqual(JSON.parse(readFileSync(join(dir,'quality-gate.json'),'utf8')),proof)
    assert.ok(readFileSync(join(dir,'report.html'),'utf8').includes('SonarQube · '+proof.status))
  }
})
