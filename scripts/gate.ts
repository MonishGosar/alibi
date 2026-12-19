import { childPath, runDirectory } from './paths.js'
import {cleanRevision} from '../src/revision.js'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {json,atomic} from '../src/ledger.js'
import {fromChecks} from './sonar-checks.js'
import {render} from '../src/report.js'
import type {Report} from '../src/types.js'

export async function gate(project:string,revision:string,token:string,request=fetch){
  if(!project||!token||!revision) throw Error('Need project key, token and Git revision')
  async function read(path:string,params:Record<string,string>){
    const url=new URL('https://sonarcloud.io/api/'+path)
    url.search=new URLSearchParams(params).toString()
    const res=await request(url,{redirect:'error',headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000)})
    if(!res.ok)throw Error('SonarQube Cloud returned HTTP '+res.status)
    return res.json()
  }
  const data=await read('project_analyses/search',{project,branch:'main',ps:'1'})
  const analysis=data.analyses?.[0]
  if(!analysis?.key || analysis.revision!==revision)throw Error('No matching main analysis for this commit')
  const result=await read('qualitygates/project_status',{analysisId:analysis.key})
  const status=result.projectStatus?.status
  if(!['OK','ERROR'].includes(status))throw Error('Gate status unavailable')
  return {project,revision,analysis:analysis.key,status:status==='OK'?'passed' as const:'failed' as const}
}

export async function githubGate(revision: string, request=fetch) {
  // The public check needs neither a local GitHub CLI nor the user's credentials.
  const endpoint = 'https://api.github.com/repos/MonishGosar/alibi/commits/main/check-runs?app_id=12526&per_page=100'
  const response = await request(endpoint, {redirect:'error', signal:AbortSignal.timeout(12000)})
  if (!response.ok) throw new Error('GitHub check request failed with HTTP ' + response.status)
  const data = await response.json()
  return fromChecks(data.check_runs, revision, 'MonishGosar_alibi')
}

export async function recordGate(
  directory: string | undefined, revision: string | undefined, github: boolean, request = fetch,
) {
  const dir=runDirectory(directory)
  const path=childPath(dir,'report.json')
  const report:Report=JSON.parse(readFileSync(path,'utf8'))
  if(!revision)throw Error('Commit or review local edits before checking the gate.')
  if(report.revision!==revision)throw Error('Regenerate the report on the current clean commit first.')
  const proof=github
    ? await githubGate(revision,request)
    : await gate(process.env.SONAR_PROJECT_KEY??'',revision,process.env.SONAR_TOKEN??'',request)
  report.sonar=proof.status
  json(childPath(dir,'quality-gate.json'),proof)
  json(path,report)
  atomic(childPath(dir,'report.html'),render(report))
  return proof
}

async function main(){
  const proof=await recordGate(process.argv[2],cleanRevision(),process.argv.includes('--github'))
  console.log(proof)
  if(proof.status!=='passed')process.exitCode=1
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1})
