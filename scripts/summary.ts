import { childPath, runDirectory } from './paths.js'
// Attach evidence only after replaying both sets of actual executable tests.
import {mkdirSync, readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {caseScript, caseStyles, spotlight} from './spotlight.js'
import {render} from '../src/report.js'
import {atomic} from '../src/ledger.js'
import type {Report} from '../src/types.js'

const input = process.argv[2]
const dir = runDirectory(input, true)
function destination(): string {
  if (input !== 'evidence/clean' && input !== 'evidence/crew') return childPath(dir, 'summary.html')
  const recorded = runDirectory('runs/recorded')
  mkdirSync(recorded, {recursive: true})
  return childPath(recorded, input === 'evidence/crew' ? 'crew.html' : 'clean.html')
}
const read=(file:string)=>JSON.parse(readFileSync(childPath(dir,...(file+'.json').split('/')),'utf8'))
const report:Report=read('report')
const changes=read('followup/changes')
const lines:string[]=[]
let extra=0,total=0,caught=0
const escape=(text:string)=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
for(const audit of report.audits){
  const change=changes.find((item:{target:string})=>item.target===audit.name)
  assert.equal(change.before,audit.generated.length)
  extra+=change.extra.length
  const proof=(key:string)=>read(key).find((item:{target:string})=>item.target===audit.name)
  const first=proof('replay'), follow=proof('followup/replay')
  assert.equal(first.pristine,'pass')
  assert.equal(follow.pristine,'pass')
  for(const finding of audit.holdoutFindings){
    if(finding.status==='invalid')continue
    total++
    const result=(row:{results:{id:string;name:string;assertionFailed:boolean}[]})=>
      row.results.find(r=>r.id===finding.id && r.name===finding.name)!.assertionFailed
    const initial=result(first),later=result(follow)
    if(finding.status==='baseline'||later)caught++
    if(initial || finding.status==='baseline')continue
    const resolved=change.extra.find((x:{solves:string[]})=>x.solves.includes(finding.id))
    lines.push('<li><b>'+escape(audit.name)+'</b> · '+escape(finding.name)+' — '+
      (later?'caught by '+escape(resolved.test):'still open')+'</li>')
  }
}
const html='<section id="repair"><h2>After revealing the faults</h2><p>The follow-up patch adds <b>'+extra+
  ' tests</b>. Replay caught <b>'+caught+' of '+total+'</b> known faults. Every original module still passed. This second pass used the answers and is excluded from the initial score.</p><ul>'+
  lines.join('')+'</ul></section>'
const exhibit = spotlight(report)
const summary = render(report, {
  exhibit, repair: html,
  styles: exhibit ? caseStyles : '',
  script: exhibit ? caseScript : '',
})
atomic(destination(), summary)
console.log(caught+'/'+total+' after '+extra+' extra tests')
