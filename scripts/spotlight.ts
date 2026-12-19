import {readFileSync} from 'node:fs'
import {isDeepStrictEqual as equal} from 'node:util'
import {hash} from '../src/ledger.js'
import {verified,holdouts} from '../src/lab.js'
import type {Report} from '../src/types.js'

type Balance={id:string;balanceCents:number}
const dollars=(cents:number)=>'$'+(cents/100).toFixed(2)

// This exhibit is specific to the supplied, trusted settlement example. Derive
// both paths from that implementation. Never run code read from an audit log.
export function spotlight(report:Report):string {
  const audit=report.audits.find(a=>a.name==='settlements')
  const issue=audit?.holdoutFindings.find(f=>f.name==='Match payment totals by row position')
  if(!audit || !issue?.witness || issue.status!=='caught')return ''
  const read=(file:string)=>readFileSync(new URL('../examples/settlements/'+file,import.meta.url),'utf8')
  const source=read('subject.mjs')
  if(hash(source)!==audit.digest)return ''
  const changes=holdouts(JSON.parse(read('hidden.json')),source,[])
  const change=changes.find(m=>m.name===issue.name)
  if(!change || issue.id!==change.id)return ''
  const reordered={invoices:[{id:'B',cents:3000},{id:'A',cents:5000}],payments:[{id:'p1',invoiceId:'A',cents:2000}]}
  const ordered={...reordered,invoices:reordered.invoices.toReversed()}
  if(!equal(issue.witness.input,reordered))return ''
  const inputs=[reordered,ordered]
  const [broken,aligned]=verified(change.source,inputs,'solve') as Balance[][]
  const [original,control]=verified(source,inputs,'solve') as Balance[][]
  const base=JSON.parse(read('baseline.json'))
  const actual=verified(change.source,base.map((c:{input:unknown})=>c.input),'solve')
  const sum=(rows:Balance[])=>rows.reduce((n,b)=>n+b.balanceCents,0)
  if(!equal(broken,issue.actual) || !equal(original,issue.witness.expected) ||
    !equal(control,original) || !equal(control,aligned) || equal(broken,original) ||
    sum(broken)!==sum(original) || !equal(actual,base.map((c:{expected:unknown})=>c.expected)))return ''
  const rows=[broken,aligned].map((bs,i)=>`<div class="posting"${i?' hidden':''}>
    ${bs.map((b,j)=>`<div class="account ${b.balanceCents!==original[j].balanceCents?'mismatch':''}"><b>Invoice ${j?'B':'A'}</b><span>${dollars(original[j].balanceCents)}</span><span>${dollars(b.balanceCents)}</span></div>`).join('')}
    <div class="account sum"><b>Total due</b><span>${dollars(sum(original))}</span><span>${dollars(sum(bs))}</span></div>
    <div class="verdict">${i?'OK  Payment reaches A. This order hides the bug.':'×  Payment reaches B. Both balances are wrong.'}</div>
  </div>`).join('')
  return `<section id="case"><div>
  <div class="eyebrow">H005 &nbsp; / &nbsp; Seeded settlement fault</div>
  <h2>Books balance.<br><em>Wrong invoice.</em></h2>
  <p>All ${base.length} existing tests pass. Then a $20 payment for invoice A goes to the first invoice in the file. Switch the row order to see what the totals hide.</p>
  <a id="witness" href="#evidence">Inspect the failing test →</a>
  <span class="prompt">Synthetic data · Recorded replay · USD</span></div>
  <div class="paper"><div class="sliphead">P1 &nbsp; / &nbsp; $20.00 → Invoice A <i class="barcode"></i></div>
  <div class="controls">Invoice order <div class="switch" role="group" aria-label="Invoice order">
    <button type="button" aria-pressed="false">A, B</button><button type="button" aria-pressed="true">B, A</button></div></div>
  <div class="account fields"><b>Account</b><span>Expected</span><span>Posted</span></div>
  <div aria-live="polite">${rows}</div>
  </div></section>`
}

export const caseStyles = `
  #case{margin:24px 0 30px;background:#182021;color:#fffdf4;display:grid;grid-template-columns:1fr 1fr;gap:5%;align-items:center;padding:clamp(24px,4vw,54px);position:relative;overflow:hidden}
  #case .eyebrow,#case .sliphead,#case .fields,#case .verdict{font:700 12px/1.45 var(--mono);letter-spacing:.08em;text-transform:uppercase}
  #case .eyebrow{color:#b7c7bd;display:flex;align-items:center;gap:10px}
  #case .eyebrow:before{content:'';height:10px;width:10px;background:#ff633e;border-radius:50%;flex-shrink:0}
  #case h2{font:normal clamp(43px,5.5vw,72px)/1.02 Georgia,serif;letter-spacing:-.055em;border:0;padding:0;margin:22px 0}
  #case h2 em{color:#ff7755}
  #case p{font-size:17px;line-height:1.5;color:#d9e1dc;max-width:38ch;margin:0 0 25px}
  #case a{color:#fffdf4;text-underline-offset:5px;font-size:15px}
  #case .paper{background:#fffdf4;color:#19201f;padding:24px 26px;box-shadow:7px 7px 0 #ff714b;position:relative}
  #case .sliphead{display:flex;justify-content:space-between;align-items:center;gap:6px;border-bottom:1px dashed #979d90;padding-bottom:14px}
  #case .barcode{background:repeating-linear-gradient(90deg,#1a2121 0 2px,transparent 2px 4px,#1a2121 4px 5px,transparent 5px 7px,#1a2121 7px 11px,transparent 11px 13px,#1a2121 13px 14px,transparent 14px 18px);height:22px;width:80px}
  #case .controls{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:17px 0 20px;font-weight:600;font-size:14px}
  #case .switch{display:inline-flex;background:#edece2;padding:3px}
  #case button{color:#303c38;border:0;font:600 14px var(--mono);padding:8px 13px}
  #case button[aria-pressed=true]{color:white;background:#202a28}
  #case button:hover{color:white;background:#425953}
  #case .account{display:grid;grid-template-columns:1fr 1fr 1fr;align-items:center;font-size:15px;padding:8px 0;gap:4px}
  #case .account span{text-align:right;font-family:var(--mono)}
  #case .fields{font-size:11px;color:#535d58}
  #case .mismatch span:last-child{color:#b22f11;background:#ffdfd5;justify-self:end;padding:1px 5px;font-weight:bold}
  #case .sum{font-weight:bold;border-top:1px solid #202a28;margin-top:5px;padding-top:12px}
  #case .verdict{font-size:12px;letter-spacing:0;text-transform:none;border-top:1px dashed #979d90;padding-top:14px;margin-top:6px;color:#a93211}
  #case .posting:last-child .verdict{color:#136243}
  #case .posting[hidden]{display:none}
  #case .prompt{font-family:var(--mono);color:#bfcbc7;display:block;font-size:12px;margin:18px 0 0}
  @media(max-width:880px){#case{grid-template-columns:1fr;gap:27px}#case p{max-width:60ch}}
  @media(max-width:500px){#case{padding:22px 16px 25px}#case h2{font-size:clamp(32px,10.7vw,46px)}#case .paper{padding:14px 12px;box-shadow:4px 4px 0 #ff714b}#case .account,#case .controls,#case button{font-size:12px}#case button{padding:6px 8px}#case .fields{font-size:9px}#case .eyebrow,#case .sliphead{font-size:10px}#case p{font-size:15px}#case .barcode{width:45px}}
  @media print{#case{break-inside:avoid;grid-template-columns:1fr 1fr}#case h2{font-size:40px}#case p{font-size:13px}#case a{display:none}}
`

export const caseScript = `
  window.addEventListener('DOMContentLoaded',()=>{
    const buttons=document.querySelectorAll('#case button')
    buttons.forEach((button,i)=>button.addEventListener('click',()=>{
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
      document.querySelectorAll('#case .posting').forEach((row,j)=>row.hidden=j===i)
    }))
    document.getElementById('witness').addEventListener('click',()=>{
      document.querySelector('#evidence form').reset()
      const query=document.getElementById('query')
      query.value='Match payment totals by row position'
      query.dispatchEvent(new Event('input',{bubbles:true}))
      const entry=document.querySelector('.entry:not([hidden])')
      if(entry)entry.open=true
    })
  })
`
