import { childPath, runDirectory } from './paths.ts'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync,existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const out=runDirectory(process.argv[2]??'runs/crash')
if(existsSync(out))throw Error('Choose a new output folder')
const launch=()=>spawn(process.execPath,['--import','tsx','src/cli.ts','--out',out,'examples/settlements'],{stdio:['ignore','pipe','inherit']})
const first=launch()
const id='settlements/discovery/M005'
let killed=false,log=''
first.stdout.on('data',chunk=>{
  log+=chunk
  process.stdout.write(chunk)
  if(!killed&&log.includes(id)){
    killed=first.kill('SIGKILL')
    console.log(new Date().toISOString(),'Sent SIGKILL to',first.pid)
  }
})
const [,sig]=await once(first,'close')
assert.equal(sig,'SIGKILL')
console.log(new Date().toISOString(),'Confirmed',sig,'Restarting with the original run directory')
const second=launch()
let resumed=''
second.stdout.on('data',chunk=>{resumed+=chunk; process.stdout.write(chunk)})
const [code]=await once(second,'close')
assert.equal(code,0)
assert.ok(!resumed.includes(id))
const ids=(log+resumed).match(/settlements\/discovery\/M\d+/g)
const report=JSON.parse(readFileSync(childPath(out,'report.json')))
assert.equal(report.resumed,1)
assert.equal(new Set(ids).size,ids.length)
assert.equal(ids.length,report.audits[0].findings.length)
console.log('Verified',ids.length,'unique completed discovery experiments. No duplicate completion.')
