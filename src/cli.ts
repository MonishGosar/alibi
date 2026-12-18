import { execFileSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { join, resolve } from 'node:path'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Ledger, now, hash, json, atomic } from './ledger.js'
import { runWorkflow } from './omega.js'
import { load, stages, type Options } from './audit.js'
import { render } from './report.js'
import type { Report,Audit } from './types.js'

async function main(){
  const {values,positionals}=parseArgs({allowPositionals:true,options:{
    out:{type:'string'},builder:{type:'string',default:'local'},budget:{type:'string',default:'6'},
    rounds:{type:'string',default:'1'},help:{type:'boolean'},
  }})
  if(values.help){console.log('npm run audit -- --out runs/id [--builder local|tirion] [--budget 6] [--rounds 1] examples/settlements examples/bookings');return}
  if(!values.out||!positionals.length)throw Error('Specify --out and one or more targets. See --help.')
  const budget=Number(values.budget), rounds=Number(values.rounds)
  if(!Number.isInteger(budget)||budget<1||budget>128||!Number.isInteger(rounds)||rounds<1||rounds>64)throw Error('Invalid budget (1–128) or rounds (1–64)')
  if(values.builder!=='local'&&values.builder!=='tirion')throw Error('Choose local or tirion')
  const options:Options={builder:values.builder,budget,rounds}
  const targets=positionals.map(p=>load(resolve(p)))
  if(new Set(targets.map(t=>t.name)).size!==targets.length)throw Error('Target names must be unique')
  const src=fileURLToPath(new URL('.',import.meta.url))
  const version=readdirSync(src).filter(f=>/\.(ts|mjs)$/.test(f)&&f!=='report.ts').sort().map(f=>hash(readFileSync(join(src,f),'utf8')))
  let revision:string|undefined
  try{
    const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
    if(!git('status','--porcelain'))revision=git('rev-parse','HEAD')
  }catch{ /* A local archive has no Git revision. */ }
  const id=hash(JSON.stringify([version,revision,options,targets.map(t=>t.fingerprint)])).slice(0,16)
  const dir=resolve(values.out)
  const db=new Ledger(dir)
  try {
    const config=await db.once('configuration',()=>({id,started:now(),options,targets:targets.map(t=>t.name)}))
    if(config.id!==id)throw Error('Inputs or engine changed. Use a new --out directory.')
    const done=db.get<Report>('complete')
    if(!done){
      const resumed=Number(db.db.prepare("SELECT count(*) AS n FROM results WHERE key LIKE 'start/%'").get()!.n)
      db.save('start/'+resumed,{pid:process.pid})
      await runWorkflow(dir,id,targets.flatMap(t=>stages(t,options,db)))
      const finished=now()
      const report:Report={id,revision,started:config.started,finished,elapsedMs:Date.parse(finished)-Date.parse(config.started),
        builder:options.builder,resumed,sonar:'not configured',audits:targets.map(t=>db.required<Audit>(t.name+'/audit'))}
      db.save('complete',report)
    }
    const report=db.required<Report>('complete')
    json(join(dir,'report.json'),report)
    atomic(join(dir,'report.html'),render(report))
    for(const a of report.audits) console.log(a.name,JSON.stringify({discovery:a.discovery,holdout:a.holdout}))
    console.log('Report:',join(dir,'report.html'))
  }finally{db.close()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
