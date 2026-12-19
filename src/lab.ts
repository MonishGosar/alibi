import { choose } from './selection.js'
import { features } from './features.js'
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

// Only the baseline, discovery results and independent contract probes
// reach the selector. Each distinct failure pattern gets one feature.
export function select(
  rows: Trial[], checks: Check[], base: number, budget: number, edges?: string[][],
): number[] {
  const failures = checks.map(() => new Set<number>())
  rows.forEach((trial, index) => {
    if (!trial.invalid) for (const i of trial.failed) failures[i].add(index)
  })
  const facts = checks.map((check, i) => {
    const set = features(check)
    set.add('pattern:' + JSON.stringify([...failures[i]]))
    for (const edge of edges?.[i] ?? []) set.add(edge)
    return set
  })
  return choose(failures, facts, checks.map(c => JSON.stringify(c.input).length), base, budget)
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
