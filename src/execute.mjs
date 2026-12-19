// The restricted Node child hosts a separate WebAssembly interpreter. Each
// input gets a fresh JS runtime with no module loader or host objects.
import { readFileSync } from 'node:fs'
import { newQuickJSWASMModuleFromVariant, Scope } from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-singlefile-cjs-release-sync'

const { source, inputs, fn } = JSON.parse(readFileSync(0, 'utf8'))
const engine = await newQuickJSWASMModuleFromVariant(variant)
const message = error => String(error?.message ?? error).slice(0, 180)
const invoke = `(entry, raw) => {
  const answer = entry(JSON.parse(raw))
  if (answer === undefined || answer?.then) throw Error('Not a sync JSON output')
  return JSON.stringify(answer)
}`

function evaluate(input) {
  return Scope.withScope(scope => {
    const vm = scope.manage(engine.newContext())
    const manage = result => scope.manage(vm.unwrapResult(result))
    vm.runtime.setMemoryLimit(16 * 1024 * 1024)
    vm.runtime.setMaxStackSize(512 * 1024)
    const deadline = performance.now() + 250
    vm.runtime.setInterruptHandler(() => performance.now() > deadline)

    // Compile the module unchanged. Only JSON, never executable text, passes
    // between the trusted adapter and the candidate as input or output.
    const module = manage(vm.evalCode(source, 'candidate.mjs', {type: 'module'}))
    const entry = scope.manage(vm.getProp(module, fn))
    if (vm.typeof(entry) !== 'function') throw new Error('Missing export: ' + fn)
    const call = manage(vm.evalCode(invoke))
    const raw = scope.manage(vm.newString(JSON.stringify(input)))
    try {
      const answer = manage(vm.callFunction(call, vm.undefined, entry, raw))
      const json = vm.getString(answer)
      if (json.length > 64000) throw new Error('Oversize result')
      return {value: JSON.parse(json)}
    } catch (error) {
      if (performance.now() > deadline) throw new Error('Execution timed out')
      return {error: message(error)}
    }
  })
}

try {
  if (!['solve', 'expected', 'valid'].includes(fn)) throw new Error('Unknown entry point')
  process.stdout.write(JSON.stringify({results: inputs.map(evaluate)}))
} catch (error) {
  process.stdout.write(JSON.stringify({invalid: message(error)}))
}
