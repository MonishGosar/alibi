import {randomRate} from './random.js'
import { findPackageJSON } from 'node:module'
import { spawnSync } from 'node:child_process'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual as same } from 'node:util'
import type { Check, Finding, Probe, Score } from './types.js'
import type { Mutation } from './mutations.js'
type Result = {value:unknown} | {error:string}
type Batch = {results: Result[]} | {invalid:string}
export type Trial = {mutant: Omit<Mutation,'source'>; failed: number[]; observed: unknown[]; invalid?:string}
const worker = fileURLToPath(new URL('./execute.mjs',import.meta.url))

const interpreterFiles = [
  'quickjs-emscripten-core', '@jitl/quickjs-singlefile-cjs-release-sync', '@jitl/quickjs-ffi-types',
].map(name => '--allow-fs-read=' + dirname(findPackageJSON(name, import.meta.url)!))

export function execute(source:string, inputs:unknown[], fn:'solve'|'expected'|'valid'='solve'): Batch {
  const child = spawnSync(process.execPath, ['--permission','--allow-fs-read='+worker,...interpreterFiles,
    '--max-old-space-size=96',worker], {
    env:{}, encoding:'utf8', timeout:6000, maxBuffer:8*1024*1024,
    input:JSON.stringify({source,inputs,fn}),killSignal:'SIGKILL',
  })
  if(child.error || child.status!==0) throw Error('Execution failed: '+(child.error?.message ?? child.stderr.slice(0,250)))
  return JSON.parse(child.stdout)
}
export function verified(source:string, inputs:unknown[], fn:'solve'|'expected'|'valid'):unknown[] {
  const batch=execute(source,inputs,fn)
  if ('invalid' in batch) throw Error(fn+': '+batch.invalid)
  return batch.results.map((x,i)=>{
    if('error' in x) throw Error(fn+' failed at input '+i+': '+x.error)
    return x.value
  })
}

export function checkReference(source:string, oracle:string, validator:string, baseline:Check[], pool:Probe[]):Check[] {
  const all = [...baseline,...pool]
  const inputs = all.map(c=>c.input)
  const valid=verified(validator,inputs,'valid')
  if(!valid.every(x=>x===true)) throw Error('Invalid probe: '+all[valid.findIndex(x=>x!==true)].name)
  const expected=verified(oracle,inputs,'expected')
  const actual=verified(source,inputs,'solve')
  for(const [i,row] of all.entries()) {
    if(i<baseline.length && !same(baseline[i].expected,expected[i])) throw Error('Baseline disagrees with oracle: '+row.name)
    if(!same(actual[i],expected[i])) throw Error('Original fails independent oracle: '+row.name+' — investigate before changing tests')
  }
  return all.map(({name,input},i)=>({name,input,expected:expected[i]}))
}

export function experiment(mutation:Mutation, checks:Check[]):Trial {
  const {source,...mutant}=mutation
  const result=execute(source,checks.map(t=>t.input))
  const trial:Trial={mutant,failed:[],observed:[]}
  if('invalid' in result) return {...trial,invalid:result.invalid}
  result.results.forEach((entry,i)=>{
    if('error' in entry || !same(entry.value,checks[i].expected)){
      trial.failed.push(i)
      trial.observed.push('error' in entry ? {exception:entry.error}:entry.value)
    }
  })
  return trial
}

export function holdouts(specs: Pick<Mutation,'name'|'from'|'to'>[], original:string, known:Mutation[]):Mutation[] {
  const seen=new Set([original,...known.map(x=>x.source)])
  return specs.map(({name,from,to},i)=>{
    if(!from || original.split(from).length!==2) throw Error('Ambiguous holdout edit: '+name)
    const source=original.replace(from,()=>to)
    if(seen.has(source)) throw Error('Duplicated holdout: '+name)
    seen.add(source)
    return {id:'H'+String(i+1).padStart(3,'0'),name,from,to,line:original.split(from)[0].split('\n').length,source}
  })
}

// Shape coverage breaks ties without consulting the evaluation faults.
function features(c:Check):Set<string> {
  const out=new Set<string>()
  const leaves:{path:string; value:string|number}[]=[]
  function visit(v:unknown,path:string){
    if ((typeof v==='string'||typeof v==='number') && leaves.length<32) leaves.push({path,value:v})
    if(Array.isArray(v)) {
      out.add(path+'#'+Math.min(v.length,3))
      if(new Set(v.map(x=>JSON.stringify(x))).size<v.length) out.add(path+'#repeat')
      for(const x of v) visit(x,path+'[]')
    } else if (v && typeof v==='object'){
      for(const [k,x] of Object.entries(v)) visit(x,path+'.'+k)
    } else if(typeof v==='number') out.add(path+'#sign'+Math.sign(v))
    else if(typeof v==='boolean') out.add(path+'#'+v)
  }
  visit(c.input,'in'); visit(c.expected,'out')
  // Keep relations rather than literal field values so renaming an ID
  // never purchases an extra slot. Cross with coarse outcome buckets.
  for(const [i,a] of leaves.entries())for(const b of leaves.slice(i+1)){
    if(typeof a.value!==typeof b.value)continue
    const relation=a.value===b.value?'=':typeof a.value==='string'?'≠':a.value<Number(b.value)?'<':'>'
    out.add(a.path+relation+b.path)
  }
  const outcome=[...out].filter(x=>x.startsWith('out')).sort((a,b)=>a.localeCompare(b,'en')).join(',')
  if(outcome)for(const key of [...out])if(key.startsWith('in'))out.add(outcome+' / '+key)
  return out
}

// Greedy set cover over surviving mutants. Spend remaining slots on new shapes,
// then cases with few overlapping failures. Test count stays within the budget.
export function select(rows:Trial[], checks:Check[], base:number, budget:number):number[] {
  const pending=new Set(rows.filter(t=>!t.invalid && !t.failed.some(i=>i<base)))
  const shapes=checks.map(features)
  const seen=new Set(shapes.slice(0,base).flatMap(s=>[...s]))
  const chosen:number[]=[]
  const remaining=checks.map((_,i)=>i).slice(base)
  while(remaining.length && chosen.length<budget) {
    const ranked=remaining.map(i=>({
      i, kills:[...pending].filter(t=>t.failed.includes(i)).length,
      novelty:[...shapes[i]].filter(k=>!seen.has(k)).length / Math.sqrt(shapes[i].size+1),
      cost:JSON.stringify(checks[i].input).length,
    }))
    const pick=ranked.sort((a,b)=>b.kills-a.kills || b.novelty-a.novelty || a.cost-b.cost || a.i-b.i)[0].i
    remaining.splice(remaining.indexOf(pick),1)
    chosen.push(pick)
    for(const f of shapes[pick])seen.add(f)
    for(const row of pending)if(row.failed.includes(pick))pending.delete(row)
  }
  return chosen
}

export function score(rows:Trial[],base:number, chosen:number[],checks:Check[]):{score:Score;findings:Finding[]} {
  const score:Score={random:0,total:0,baseline:0,single:0,improved:0,invalid:0}
  const findings=rows.map((t):Finding=>{
    if(t.invalid){score.invalid++;return {...t.mutant,status:'invalid',actual:t.invalid}}
    score.total++
    const original=t.failed.find(i=>i<base)
    if(original!==undefined)score.baseline++
    score.random=(score.random??0)+(original!==undefined?1:randomRate(checks.length-base,t.failed.length,chosen.length))
    if(t.failed.some(i=>i<base+chosen.length))score.single++
    const hit=original??chosen.find(i=>t.failed.includes(i))
    if(hit===undefined)return {...t.mutant,status:'survived'}
    score.improved++
    return {...t.mutant,witness:checks[hit],status:original!==undefined?'baseline':'caught',actual:t.observed[t.failed.indexOf(hit)]}
  })
  return {score,findings}
}
