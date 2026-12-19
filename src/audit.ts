import { readFileSync, mkdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { checkReference, experiment, holdouts, select, score, verified, type Trial } from './lab.js'
import { type Audit, type Probe, type Check } from './types.js'
import { mutate, type Mutation } from './mutations.js'
import { atomic, hash, json, Ledger } from './ledger.js'
import { sensitivities } from './edges.js'
import { consult } from './team.js'
import { ask, parseProbe } from './tirion.js'

export type Options={builder:'local'|'tirion';budget:number;rounds:number}
export function load(dir:string){
  const file=(key:string)=>readFileSync(join(dir,key),'utf8')
  const name=basename(dir)
  if(!/^[\w-]+$/.test(name))throw Error('Use a simple directory name for each target')
  const source=file('subject.mjs'), oracle=file('oracle.mjs'), validate=file('validate.mjs')
  const baseline=JSON.parse(file('baseline.json')) as Check[]
  const candidates=JSON.parse(file('cases.json')) as Probe[]
  const contract=file('contract.md')
  if(!baseline.length || !candidates.length)throw Error('A baseline and a probe pool are required')
  // Only an opaque file digest enters the run identity. The evaluator opens the
  // held-out edits after checks have been frozen. Never include them in prompts.
  const digest=hash(source)
  const fingerprint=hash(JSON.stringify([name,digest,oracle,validate,baseline,candidates,contract,hash(file('hidden.json'))]))
  return {name,file,source,oracle,validate,baseline,candidates,contract,digest,fingerprint}
}
type Target=ReturnType<typeof load>
type Frozen={chosen:number[];checks:Check[];trials:Trial[]}
export function testFile(generated:Check[]){
  return [
    "import { test } from 'node:test'",
    "import assert from 'node:assert/strict'",
    "import { solve } from './subject.mjs'",
    '',
    ...generated.flatMap(({name,input,expected})=>[
      'test('+JSON.stringify(name)+', () => {',
      '  const input = JSON.parse('+JSON.stringify(JSON.stringify(input))+')',
      '  const expected = JSON.parse('+JSON.stringify(JSON.stringify(expected))+')',
      '  assert.deepStrictEqual(solve(input), expected)',
      '})','',
    ])
  ].join('\n').trimEnd()+'\n'
}
export function publishTests(path:string, generated:Check[],source:string){
  const code=testFile(generated)
  atomic(join(path,'subject.mjs'),source)
  atomic(join(path,'alibi.test.mjs'),code)
  const lines=code.trimEnd().split('\n')
  const patch=['diff --git a/alibi.test.mjs b/alibi.test.mjs','new file mode 100644',
    '--- /dev/null','+++ b/alibi.test.mjs','@@ -0,0 +1,'+lines.length+' @@',...lines.map(l=>'+'+l)]
  atomic(join(path,'tests.patch'),patch.join('\n')+'\n')
  json(join(path,'frozen.json'), {sha256:hash(code),generated})
}

// The same solver is never used as its own source of expected results.
async function propose(t:Target,options:Options,ledger:Ledger):Promise<Probe[]> {
  const pool=[...t.candidates]
  const seen=[...t.baseline,...pool].map(p=>p.input)
  const fresh=(p:Probe)=>!seen.some(x=>same(x,p.input))
  const suggestions:Probe[]=[]
  if(options.builder==='tirion'){
    for(let i=0;i<options.rounds;i++){
      const key=t.name+'/teams/'+i
      const example=t.candidates[i%t.candidates.length].input
      const hint=[...pool,...suggestions].map(x=>x.name).slice(-16).join(', ')
      const response=await consult(t.contract+'\nAlready covered: '+hint,example,
        (agent,prompt)=>ledger.once(key+'/'+agent+'/'+hash(prompt).slice(0,12),()=>ask(prompt)))
      const probe=parseProbe(response)
      if(probe && fresh(probe) && verified(t.validate,[probe.input],'valid')[0]===true){
        suggestions.push(probe); seen.push(probe.input)
        await ledger.once(key+'/accepted',()=>probe)
      }else await ledger.once(key+'/rejected',()=>({reason:'Malformed, duplicate or out of contract'}))
    }
  }
  // Generate additional inputs, never expected answers, by reordering and
  // replaying list entries. Let the independent contract adjudicate each one.
  const variations:Probe[]=[]
  for(const item of [...pool,...suggestions]) {
    if(!item.input || typeof item.input!=='object' || Array.isArray(item.input))continue
    for(const [key,list] of Object.entries(item.input)){
      if(!Array.isArray(list)||!list.length)continue
      for(const [op,sequence] of [['reverse',list.toReversed()],['replay',[...list,list[0]]],['omit',list.slice(1)]] as const){
        const p={name:item.name+' · '+op+' '+key,input:{...item.input,[key]:sequence}}
        if(fresh(p)){variations.push(p);seen.push(p.input)}
      }
    }
  }
  const bounded=variations.slice(0,128)
  const ok=verified(t.validate,bounded.map(p=>p.input),'valid')
  return [...pool,...suggestions,...bounded.filter((_,i)=>ok[i]===true)]
}
export function stages(t:Target,options:Options,db:Ledger){
  const {name,baseline,source,digest}=t
  const path=join(db.dir,name)
  mkdirSync(path,{recursive:true})
  const base=baseline.length
  const batch=async(kind:string,mutants:Mutation[],checks:Check[])=>{
    const out:Trial[]=[]
    for(const m of mutants)out.push(await db.once(name+'/'+kind+'/'+m.id,()=>experiment(m,checks)))
    return out
  }
  return [
    {name:name+' · design probes',async run(){
      await db.once(name+'/probes',()=>propose(t,options,db))
    }},
    {name:name+' · validate independent reference',async run(){
      await db.once(name+'/reference',()=>checkReference(source,t.oracle,t.validate,baseline,db.required(name+'/probes')))
    }},
    {name:name+' · challenge and select',async run(){
      const checks=db.required<Check[]>(name+'/reference')
      const trials=await batch('discovery',mutate(source),checks)
      const edges = await db.once(name+'/edges', () => sensitivities(
        checks, inputs => verified(t.validate, inputs, 'valid'),
        inputs => verified(t.oracle, inputs, 'expected'),
      ).map(set => [...set]))
      const chosen=select(trials,checks,base,options.budget,edges)
      const frozen=await db.once<Frozen>(name+'/freeze',()=>({chosen,checks,trials}))
      publishTests(path,frozen.chosen.map(i=>frozen.checks[i]),source)
    }},
    {name:name+' · independently evaluate frozen tests',async run(){
      const {chosen,checks,trials}=db.required<Frozen>(name+'/freeze')
      const blind=holdouts(JSON.parse(t.file('hidden.json')),source,mutate(source))
      const evaluated=await batch('holdout',blind,checks)
      const a=score(trials,base,chosen,checks), b=score(evaluated,base,chosen,checks)
      const rounds=Array.from({length:options.rounds},(_,i)=>name+'/teams/'+i)
      const accepted=rounds.filter(k=>db.get(k+'/accepted')).length
      const rejected=rounds.filter(k=>db.get(k+'/rejected')).length
      const proposals=rounds.flatMap(k=>db.get<Probe>(k+'/accepted')??[])
      const result:Audit={name,digest,proposals,accepted,rejected,probeCount:checks.length-base,baselineCount:base,
        generated:chosen.map(i=>checks[i]),discovery:a.score,holdout:b.score,findings:a.findings,holdoutFindings:b.findings}
      await db.once(name+'/audit',()=>result)
      json(join(path,'audit.json'),result)
      db.log()
    }},
  ]
}
