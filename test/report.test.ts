import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { render } from '../src/report.js'
import type { Report } from '../src/types.js'

function checkPolicy(html: string) {
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]
  assert.ok(policy && policy.includes("default-src 'none'"))
  assert.doesNotMatch(html, /unsafe-inline| style="/)
  for (const tag of ['style', 'script']) {
    const blocks = html.split('<' + tag + '>')
    assert.equal(blocks.length, 2)
    const body = blocks[1].split('</' + tag + '>')[0]
    const digest = createHash('sha256').update(body).digest('base64')
    assert.ok(policy.includes(tag + "-src 'sha256-" + digest + "'"))
  }
}

test('offline evidence and fresh reports only authorize their static CSS and JavaScript', () => {
  checkPolicy(readFileSync('evidence/crew/summary.html', 'utf8'))
  for (const run of ['crew', 'clean', 'selector', 'tirion']) {
    const root = new URL('../evidence/' + run + '/', import.meta.url)
    const data: Report = JSON.parse(readFileSync(new URL('report.json', root), 'utf8'))
    data.audits[0].generated[0].name = '</script><script>unexpected()</script>'
    data.sonar = 'failed'
    const html = render(data)
    assert.match(html, /&lt;script&gt;unexpected/)
    assert.match(html, /class="alert">SonarQube · failed/)
    checkPolicy(html)
  }
})

test('empty reports display missing results, elapsed time and escaped run metadata', () => {
  const html = render({
    id: '<pending>', started: '', finished: 'unknown', elapsedMs: 42,
    sonar: 'not checked', audits: [], builder: 'local', resumed: 0,
  })
  assert.match(html, /&lt;pending&gt;/)
  assert.match(html, /No valid mutations were scored/)
  assert.match(html, /No targets were evaluated/)
  assert.match(html, /42 ms/)
  checkPolicy(html)
})
