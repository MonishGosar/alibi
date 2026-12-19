import assert from 'node:assert/strict'
import test from 'node:test'
import {fromChecks} from '../scripts/sonar-checks.js'

const project='MonishGosar_alibi'
const revision='fcc815745db79b374b9653643774fa7221c84de8'
const check={
  id:155636300184,app:{id:12526},head_sha:revision,status:'completed',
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
