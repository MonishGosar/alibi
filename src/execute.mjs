// One short-lived, permission-restricted process per candidate. Trusted JS only.
// Separate VM realms stop state carrying over between test inputs.
import { readFileSync } from 'node:fs'
import { Script } from 'node:vm'
const { source, inputs, fn } = JSON.parse(readFileSync(0, 'utf8'))
try {
  const body = source.replace(new RegExp('export\\s+function\\s+' + fn + '\\s*\\('), 'function '+fn+'(')
  const script = new Script('"use strict";\n'+body+'\n;const answer='+fn+'(JSON.parse(raw)); if (answer === undefined || answer?.then) throw Error("Not a sync JSON output"); JSON.stringify(answer)')
  const results = inputs.map(input => {
    try {
      const json = script.runInNewContext({raw: JSON.stringify(input)}, {
        timeout: 250, microtaskMode: 'afterEvaluate', contextCodeGeneration: { strings:false, wasm:false },
      })
      if (json.length > 64000) throw Error('Oversize result')
      return { value: JSON.parse(json) }
    } catch (e) {
      if (e.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') throw e
      return { error: String(e.message).slice(0,180) }
    }
  })
  process.stdout.write(JSON.stringify({results}))
} catch (e) {
  process.stdout.write(JSON.stringify({invalid:String(e.message).slice(0,180)}))
}
