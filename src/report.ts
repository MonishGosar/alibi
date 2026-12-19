import { createHash } from 'node:crypto'
import { detectionRate } from "./metrics.js"
import type { Report } from './types.js'

type Audit = Report['audits'][number]
type Finding = Audit['findings'][number]
type Score = Audit['holdout']
const statuses = {
  survived: 'Survived',
  invalid: 'Invalid',
  caught: 'New catch',
  baseline: 'Baseline',
} as const

function escape(value: unknown): string {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}
function count(n: number, singular: string): string {
  return `${n} ${singular}${n === 1 ? '' : 's'}`
}
function duration(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  if (seconds < 1) return ms + ' ms'
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n, i) => (n || i === 2) ? n + ['h', 'm', 's'][i] : '').filter(Boolean).join(' ')
}
function combine(audits: Audit[], key: 'discovery' | 'holdout'): Score {
  const result: Score = { random: 0, total: 0, baseline: 0, single: 0, improved: 0, invalid: 0 }
  for (const audit of audits) {
    for (const field of Object.keys(result) as (keyof Score)[]) result[field] = (result[field] ?? 0) + Number(audit[key][field] ?? 0)
  }
  return result
}

function chart(score: Score): string {
  function bar(label: string, n: number): string {
    const percent = score.total ? 100 * n / score.total : 0
    return `<div class="bar"><span>${label}</span>
      <progress class="track" value="${percent}" max="100" aria-label="${label}"></progress>
      <strong>${escape(Number.isInteger(n)?n:n.toFixed(1))}</strong><span class="pct">${detectionRate(n,score.total)}</span></div>`
  }
  return `<div class="chart">${bar('Baseline', score.baseline)}${bar('First N', score.single)}${score.random === undefined ? '' : bar('Random',score.random)}${bar('ALIBI', score.improved)}</div>`
}

function dataBlock(label: string, value: unknown): string {
  return `<div><span class="micro">${label}</span><pre>${escape(JSON.stringify(value, null, 2))}</pre></div>`
}

function target(audit: Audit): string {
  const tests = audit.generated.map(check => `<details class="test">
    <summary>${escape(check.name)}</summary><div class="pair">${dataBlock('Input', check.input)}
    ${dataBlock('Expected', check.expected)}</div></details>`).join('')
  function result(label: string, score: Score): string {
    return `<span><small>${label}</small>${escape(score.baseline)} → <b>${escape(score.improved)}</b> / ${escape(score.total)}</span>`
  }
  return `<details class="target">
    <summary><strong>${escape(audit.name)}</strong>
      <span><small>New tests</small>${audit.generated.length}</span>
      ${result('Discovery', audit.discovery)}${result('Holdout', audit.holdout)}</summary>
    <div class="body"><p>${escape(count(audit.baselineCount, 'baseline test'))} · ${escape(count(audit.probeCount, 'probe'))} · ${escape(count(audit.discovery.invalid + audit.holdout.invalid, 'invalid mutation'))}</p>
    <div class="pair"><div><div class="micro">Discovery</div>${chart(audit.discovery)}</div>
    <div><div class="micro">Holdout</div>${chart(audit.holdout)}</div></div>
${audit.proposals?.map(p=>dataBlock(p.name+' · proposed input',p.input)).join('')??''}
    <h3>Selected tests</h3>${tests || 'No new tests selected.'}
    <p class="note">Digest <code>${escape(audit.digest)}</code></p></div></details>`
}

function evidence(finding: Finding): string {
  if (finding.witness) {
    return `<h3>${escape(finding.witness.name)}</h3><div class="pair">
      ${dataBlock('Test input', finding.witness.input)}
      <div>${dataBlock('Expected', finding.witness.expected)}
      ${dataBlock('With mutation', finding.actual)}</div></div>`
  }
  if (finding.status === 'invalid') return `<p>Excluded from the score.</p>${dataBlock('Evaluation error', finding.actual ?? 'No reason recorded')}`
  if (finding.status === 'survived') return '<p>Neither the baseline nor the selected tests detected this change. Look for a valid input that changes the result, or confirm the two versions are equivalent.</p>'
  return '<p>No failing test was recorded in this report.</p>'
}

function entry(finding: Finding, name: string, suite: string): string {
  const { status, id, line, from, to } = finding
  return `<details class="entry" data-status="${escape(status)}" data-target="${escape(name)}" data-suite="${suite}">
    <summary><span class="status ${escape(status)}">${escape(statuses[status])}</span>
      <strong>${escape(finding.name)}</strong><span class="location">${escape(name)} · L${escape(line)}</span>
      <span class="micro">${suite}</span></summary>
    <div class="body"><div class="micro">Mutation ${escape(id)} · Line ${escape(line)}</div>
      <div class="diff"><pre><i>−</i>${escape(from)}</pre><pre><i>+</i>${escape(to)}</pre></div>
      ${evidence(finding)}</div></details>`
}

function ledger(audits: Audit[]): string {
  const findings = audits.flatMap(a => [
    ...a.holdoutFindings.map(f => ({ f, name: a.name, suite: 'Holdout' })),
    ...a.findings.map(f => ({ f, name: a.name, suite: 'Discovery' })),
  ])
  const order = Object.keys(statuses) as Finding['status'][]
  findings.sort((a, b) => order.indexOf(a.f.status) - order.indexOf(b.f.status))
  const choices = order.map(status =>
    `<option value="${status}">${statuses[status]} (${findings.filter(item => item.f.status === status).length})</option>`).join('')
  return `<section id="evidence"><h2>Mutation evidence <span id="number" aria-live="polite">${findings.length}</span></h2>
    <form class="interactive">
      <select aria-label="Result" id="status"><option value="">All results</option>${choices}</select>
      <select aria-label="Target" id="target"><option value="">All targets</option>
        ${audits.map(a => `<option>${escape(a.name)}</option>`).join('')}</select>
      <select aria-label="Suite" id="suite"><option value="">Both sets</option><option>Holdout</option><option>Discovery</option></select>
      <input id="query" type="search" placeholder="Search code or tests" aria-label="Search evidence">
      <button type="reset">Clear</button>
    </form>
    <p id="empty" ${findings.length ? 'hidden' : ''}>No matching mutations.</p>
    ${findings.map(({ f, name, suite }) => entry(f, name, suite)).join('')}</section>`
}

const css = `
:root{--ink:#1d1d18;--muted:#65645d;--line:#d4d0c5;--paper:#faf8f1;--red:#bf3218;--hot:#ea4722;--mono:"SFMono-Regular",Consolas,"Liberation Mono",monospace}
*{box-sizing:border-box}
body{margin:0 auto;padding:24px 5% 48px;max-width:1230px;color:var(--ink);background:var(--paper);font:16px/1.5 Arial,Helvetica,sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
h1,h2,h3,p{margin:0}
.micro,small,.status,header time,footer,code,.location,.pct,#number{font:12px/1.5 var(--mono)}
.micro,small,header time,.status{font-weight:bold;text-transform:uppercase;letter-spacing:.08em}
.micro,small,header time,.pct,.note,.location,footer{color:var(--muted)}
header,.brand,.review,footer{display:flex;align-items:center;gap:18px}
header{padding-bottom:17px;border-bottom:4px double var(--ink)}
header time{margin-left:auto}
.run{display:flex;gap:6px 22px;flex-wrap:wrap;padding-top:13px;color:var(--muted);font:12px/1.4 var(--mono)}
.brand{gap:11px;font-size:34px;font-weight:900;line-height:1;letter-spacing:-.065em}
h1,h2,.caption{font:normal 34px/1.12 Georgia,"Times New Roman",serif;letter-spacing:-.035em}
h1{font-size:24px;padding-left:18px;border-left:1px solid var(--line);font-style:italic}
.hero,.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:5%}
.hero{align-items:center;padding:28px 0 38px}
.total{font:normal clamp(82px,11vw,138px)/1 Georgia,"Times New Roman",serif;letter-spacing:-.07em;color:var(--red);display:flex;align-items:baseline;gap:.13em;flex-wrap:wrap}
.total span{font-size:62%;color:var(--ink)}
.total i{font:200 .6em/1 Georgia,serif;color:#ada99e;transform:rotate(8deg)}
.caption{font-size:clamp(24px,2.4vw,32px);margin:5px 0 12px}
.chart{margin:15px 0 17px;display:grid;gap:12px}
.bar{display:grid;grid-template-columns:5em 1fr 3em 3.2em;align-items:center;text-align:right;gap:8px;font-size:14px}
.bar span:first-child{text-align:left}
.bar:last-child{font-weight:bold;color:var(--red)}
.track{appearance:none;height:14px;min-width:0;width:100%;border:0;background:#e8e4d9;--fill:#373733}
.track::-webkit-progress-bar{background:#e8e4d9}
.track::-webkit-progress-value{background:var(--fill)}
.track::-moz-progress-bar{background:var(--fill)}
.bar:nth-child(2) .track{--fill:repeating-linear-gradient(-45deg,#45453f 0 2px,transparent 2px 4px)}
.bar:last-child .track{--fill:var(--hot)}
.note{font-size:14px;line-height:1.55}
.review{background:#efece2;padding:15px 20px;border-left:4px solid var(--hot);gap:14px;flex-wrap:wrap}
.review .micro{color:var(--red)}
.review a{color:inherit;text-decoration-thickness:1px;text-underline-offset:4px}
.review a:hover,.alert{color:var(--red)}
section{margin-top:38px}
h2{margin-bottom:15px}
#number{display:inline-block;vertical-align:middle;letter-spacing:0;border:1px solid var(--line);padding:2px 7px}
h3{font-size:17px;margin:22px 0 10px}
summary{list-style:none;display:grid;gap:13px;align-items:center;cursor:pointer;min-height:58px;padding:12px 10px 12px 0}
summary::-webkit-details-marker{display:none}
summary::after{content:'+';font:22px/1 var(--mono);justify-self:end}
details[open]>summary::after{content:'−';color:var(--red)}
details{border-top:1px solid var(--line)}
section>details:first-of-type{border-color:var(--ink)}
section>details:last-of-type{border-bottom:1px solid var(--line)}
summary:hover,details[open]>summary{background:#efede4}
.target>summary{grid-template-columns:2fr 1fr 1.3fr 1.3fr 20px;font-size:16px}
.target>summary strong{font-size:19px;letter-spacing:-.025em}
small{display:block;font-size:11px;margin-bottom:3px}
.body{padding:23px;border-left:2px solid var(--ink);margin:0 0 14px;background:#fffefa}
.body>p{margin:4px 0 18px}
.body>:last-child{margin-bottom:0}
.test summary{grid-template-columns:1fr 20px;font-size:15px;min-height:44px}
.test .pair{margin:12px 0 16px}
pre{font:13px/1.55 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f2eb;margin:6px 0 14px;padding:12px}
.diff{margin-top:12px}
.diff pre{margin:0;padding:7px 12px;display:flex;gap:14px}
.diff pre:first-child{background:#e6f1e9;color:#1d5534}
.diff pre:last-child{background:#fce7df;color:#93321e;margin-bottom:16px}
.diff i{font-style:normal}
.interactive{display:none}
.js form{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:15px}
.js button{display:inline-flex}
select,input,button{background:transparent;color:var(--ink);border:1px solid #b6b2a7;border-radius:2px;font:14px/1.3 Arial,sans-serif;padding:9px 10px;min-width:0;max-width:100%}
input{flex:1 1 160px}
select,button{cursor:pointer}
button:hover{background:var(--ink);color:var(--paper)}
:focus-visible{outline:2px solid var(--red);outline-offset:3px}
.entry summary{grid-template-columns:125px 2fr 1fr 95px 20px}
.status{letter-spacing:.045em}
.status::before{display:inline-block;content:'';width:8px;height:8px;margin-right:9px;background:currentColor}
.caught{color:#176244}
.baseline{color:var(--muted)}
.baseline::before{border-radius:50%}
.survived,.invalid{color:var(--red)}
.invalid::before{transform:rotate(45deg);background:none;box-shadow:inset 0 0 0 1.5px currentColor}
footer{border-top:2px solid var(--ink);padding-top:14px;margin-top:42px;flex-wrap:wrap;gap:6px 22px}
footer strong{color:var(--ink)}
@media(max-width:810px){
  .hero,.pair{grid-template-columns:1fr;gap:22px}
  .hero{padding:28px 0}
  .total{font-size:94px}
  .entry summary{grid-template-columns:120px 1fr 18px;gap:3px}
  .entry summary::after{grid-area:1/3/3/4}
  .entry .micro{grid-area:2/1}
  .entry .location{grid-area:2/2}
  header{flex-wrap:wrap;gap:12px}
  header time{order:4;flex-basis:100%}
  header button{margin-left:auto}
}
@media(max-width:580px){
  body{padding:18px 16px 34px}
  h1{font-size:19px;padding-left:10px}
  .brand{font-size:26px;gap:6px}
  .brand svg{width:32px}
  header button{padding:6px}
  .target>summary{grid-template-columns:1fr 1.25fr 1.25fr 15px;gap:7px;font-size:14px}
  .target>summary strong{grid-column:1/4}
  .target>summary::after{grid-area:1/4}
  .body{padding:13px}
  .review{gap:8px 14px;padding:14px}
  .review .micro{width:100%}
  .bar{grid-template-columns:4.5em 1fr 2em 2.7em;gap:6px}
  .entry summary{grid-template-columns:101px 1fr 16px;font-size:15px}
  .status,.micro,small{font-size:10px}
  form select{flex:1 1 120px}
}
@media print{
  body{background:white;padding:0;font-size:12px;print-color-adjust:exact}
  .js .interactive{display:none}
  .hero{grid-template-columns:1fr 1fr}
  .total{font-size:65px}
  summary,.pair,.review,.hero{break-inside:avoid}
  section,h2,summary{break-after:avoid}
}
`

const script = `
const byId = id => document.getElementById(id);
const rows = Array.from(document.querySelectorAll('.entry'));
const form = document.querySelector('form');
function filter() {
  const query = byId('query').value.toLowerCase().trim();
  let count = 0;
  for (const row of rows) {
    const matches = ['target','suite','status'].every(key =>
      !byId(key).value || byId(key).value === row.dataset[key]);
    row.hidden = !matches || (query.length > 0 && !row.textContent.toLowerCase().includes(query));
    if (!row.hidden) count++;
  }
  byId('number').textContent = String(count);
  byId('empty').hidden = count > 0;
}
form.addEventListener('input', filter);
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('reset', () => setTimeout(filter, 0));
for (const link of document.querySelectorAll('[data-show]')) {
  link.addEventListener('click', () => {
    form.reset();
    byId('status').value = link.dataset.show;
    filter();
  });
}
byId('print').addEventListener('click', () => window.print());
document.querySelector('a[href="#targets"]')?.addEventListener('click', () => {
  document.querySelectorAll('.target').forEach(row => { row.open = !!row.querySelector('.test'); });
});
document.documentElement.classList.add('js');
`

function review(survived: number, invalid: number, tests: number): string {
  const actions: string[] = []
  if (survived) actions.push(`<a data-show="survived" href="#evidence">Inspect ${survived} surviving ${survived === 1 ? 'mutation' : 'mutations'}</a>`)
  if (invalid) actions.push(`<a data-show="invalid" href="#evidence">Check ${count(invalid, 'invalid mutation')}</a>`)
  if (tests) actions.push(`<a href="#targets">Review ${count(tests, 'new test')}</a>`)
  return actions.length ? `<aside class="review"><span class="micro">For review</span>${actions.join('')}</aside>` : ''
}

// Hash only our static assets. Report values never contribute executable text.
function integrity(text: string): string {
  return "'sha256-" + createHash('sha256').update(text).digest('base64') + "'"
}

interface Supplement {
  exhibit: string
  repair: string
  styles: string
  script: string
}

export function render(report: Report, supplement?: Supplement): string {
  const styles = css + (supplement?.styles ?? '')
  const javascript = script + (supplement?.script ?? '')
  const { audits, finished, sonar } = report
  const discovery = combine(audits, 'discovery')
  const holdout = combine(audits, 'holdout')
  const score = holdout.total ? holdout : discovery
  const tests = audits.reduce((n, a) => n + a.generated.length, 0)
  const survived = discovery.total + holdout.total - discovery.improved - holdout.improved
  const extra = score.improved - score.baseline
  const date = new Date(finished)
  const edition = Number.isFinite(date.getTime()) ? date.toLocaleDateString('en-GB', {
    timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric',
  }) : finished
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${integrity(javascript)}; style-src ${integrity(styles)}; base-uri 'none'; form-action 'none'">
<title>ALIBI · Morning report · ${escape(report.id)}</title>
<style>${styles}</style></head><body>
<header><div class="brand"><svg width="46" height="38" viewBox="0 0 46 38" aria-hidden="true">
<path fill="#ea4722" d="M2 22a21 21 0 0 1 42 0Z"/><path stroke="currentColor" stroke-width="3" d="M0 26h46M6 31h34M14 36h18"/></svg>ALIBI</div>
<h1>Morning report</h1><time datetime="${escape(finished)}">${escape(edition)} UTC</time>
<button id="print" class="interactive">Print</button></header>
<main>${supplement?.exhibit ?? ''}
<div class="run"><span>Elapsed · ${escape(duration(report.elapsedMs))}</span>
<span>Resumes · ${escape(report.resumed)}</span><span>Builder · ${escape(report.builder)}</span>
${report.builder==='tirion'?'<span>Model probes · '+audits.reduce((n,a)=>n+(a.accepted??0),0)+' accepted, '+audits.reduce((n,a)=>n+(a.rejected??0),0)+' rejected</span>':''}
<span class="${sonar === 'failed' ? 'alert' : ''}">SonarQube · ${escape(sonar)}</span></div>
<div class="hero">
<div><div class="total">${escape(score.improved)} <i>/</i> <span>${escape(score.total)}</span></div>
<div class="caption">${holdout.total ? 'Holdout' : 'Discovery'} mutations caught</div>
<p>${score.total ? `<b>${extra ? extra + ' more than baseline' : 'Matched baseline'}</b> with ${count(tests, 'new test')}.` : 'No valid mutations were scored.'}</p></div>
<div><div class="micro">${holdout.total ? 'Holdout' : 'Discovery'} · Detection by test suite</div>
${chart(score)}
<p class="note">${holdout.total ? 'Holdout mutations were set aside during test selection.' : 'No valid holdout results. Discovery mutations informed test selection.'}
First N adds the first probes to the baseline, matching ALIBI’s test count for each target. Random shows the expected catches from a uniform sample of that size.</p></div></div>
${review(survived, discovery.invalid + holdout.invalid, tests)}
${supplement?.repair ?? ''}<section id="targets"><h2>Test suites</h2>
${audits.map(target).join('') || '<p>No targets were evaluated.</p>'}</section>
${ledger(audits)}</main>
<footer><span><strong>Run</strong> ${escape(report.id)}</span>
<span>${escape(report.started)} → ${escape(finished)}</span>
<span>Elapsed time includes stops.</span></footer>
<script>${javascript}</script></body></html>`
}
