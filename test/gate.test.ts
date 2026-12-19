import test from 'node:test'
import assert from 'node:assert/strict'
import {gate} from '../scripts/gate.js'
test('gate checks main commit and requests its exact analysis, never accepting stale green',async()=>{
  for(const status of ['ERROR','OK','NONE']){
    const mock:typeof fetch=async(url,init)=>{
      assert.equal(init?.redirect,'error')
      const u=new URL(String(url))
      assert.equal(u.hostname,'sonarcloud.io')
      if(u.pathname.includes('search')){
        assert.equal(u.searchParams.get('branch'),'main')
        return Response.json({analyses:[{revision:'abc',key:'id1'}]})
      }
      assert.equal(u.searchParams.get('analysisId'),'id1')
      return Response.json({projectStatus:{status}})
    }
    await assert.rejects(gate('app','def','token',mock),/matching/)
    const result=gate('app','abc','token',mock)
    if(status==='NONE')await assert.rejects(result,/unavailable/)
    else assert.equal((await result).status,status==='OK'?'passed':'failed')
  }
})

test('missing credentials and unsuccessful API responses cannot prove a pass',async()=>{
  const unavailable=async()=>new Response(null,{status:503})
  await assert.rejects(gate('app','abc','',unavailable),/Need project/)
  await assert.rejects(gate('app','abc','sample',unavailable),/HTTP 503/)
})
