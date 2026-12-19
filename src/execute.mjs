// Trusted, synchronous modules only. The parent supplies a permission-restricted
// process with an empty environment and a hard deadline for the entire batch.
import { readFileSync } from 'node:fs'
import { createContext, Script, SourceTextModule } from 'node:vm'

const { source, inputs, fn } = JSON.parse(readFileSync(0, 'utf8'))
const limits = { timeout: 250 }
const message = error => String(error?.message ?? error).slice(0, 180)

// No source rewriting or interpolation. Inputs cross the realm as JSON and
// only the explicitly requested, import-free export can be called.
const invoke = new Script(`
  const answer = entry(JSON.parse(raw))
  if (answer === undefined || answer?.then) throw Error('Not a sync JSON output')
  JSON.stringify(answer)
`)

async function evaluate(input) {
  const context = createContext({}, {
    microtaskMode: 'afterEvaluate', codeGeneration: { strings: false, wasm: false },
  })
  const candidate = new SourceTextModule(source, { context })
  await candidate.link(() => { throw new Error('Imports are not allowed') })
  if (candidate.hasAsyncGraph?.()) throw new Error('Async modules are not allowed')
  await candidate.evaluate(limits)
  const entry = candidate.namespace[fn]
  if (typeof entry !== 'function') throw new Error('Missing export: ' + fn)
  try {
    context.entry = entry
    context.raw = JSON.stringify(input)
    const json = invoke.runInContext(context, limits)
    if (json.length > 64000) throw new Error('Oversize result')
    return { value: JSON.parse(json) }
  } catch (error) {
    if (error?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') throw error
    return { error: message(error) }
  }
}

try {
  if (!['solve', 'expected', 'valid'].includes(fn)) throw new Error('Unknown entry point')
  const results = []
  for (const input of inputs) results.push(await evaluate(input))
  process.stdout.write(JSON.stringify({ results }))
} catch (error) {
  process.stdout.write(JSON.stringify({ invalid: message(error) }))
}
