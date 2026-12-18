import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type { Probe } from './types.js'

export async function ask(prompt:string,timeout=240):Promise<string> {
  // Nothing from the evaluator is mounted in the coding worker's working folder.
  const cwd=mkdtempSync(join(tmpdir(),'alibi-tirion-'))
  try {
    const {stdout}=await promisify(execFile)('tirion',[
      '--mode','ask','--reasoning-effort','off','--max-output-tokens','512','--deny-tool','*','--max-model-requests','1',
      '--prompt-permission-mode','fail-on-ask','--timeout',String(timeout),'--prompt',prompt,
    ],{cwd, timeout:(timeout+15)*1000, maxBuffer:128*1024,killSignal:'SIGKILL'})
    const answer=stdout.trim()
    if(!answer)throw Error('Empty model response')
    return answer
  } catch(e) {
    const code=(e as NodeJS.ErrnoException).code
    throw Error('Tirion call failed ('+(code??'timeout or empty reply')+'). Check tirion auth status and the active model. Rerun to resume.')
  } finally {rmSync(cwd,{recursive:true,force:true})}
}
export function parseProbe(answer:string):Probe|undefined{
  const text=answer.replace(/<think>[\s\S]*?<\/think>/g,'').trim()
  const start=text.indexOf('{'),end=text.lastIndexOf('}')
  if(start<0||end<start||end-start>12000)return
  try{
    const value=JSON.parse(text.slice(start,end+1))
    if(typeof value.name==='string'&&value.name.trim()&&Object.hasOwn(value,'input'))
      return {name:'Tirion · '+value.name.trim().slice(0,100),input:value.input}
  }catch{ /* Reject malformed output. Never evaluate model code. */ }
}
