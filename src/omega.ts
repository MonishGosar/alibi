import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  AgentWorkflowRunner, FileOmegaDurableTaskJournalStore, OmegaRuntime,
  defineWorkflow, tool, toolStep, type AgentWorkflowCheckpoint,
} from '@future-agi/omega-core'

type Stage = { name: string; run: () => Promise<void> }

async function loadCheckpoint(path: string): Promise<AgentWorkflowCheckpoint | undefined> {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

/** A stage can restart mid-work. Its own writes must be safe to repeat. */
export async function runWorkflow(dir: string, id: string, stages: Stage[]): Promise<void> {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error('Invalid workflow id')
  if (!stages.length) return
  await mkdir(dir, { recursive: true })
  const path = join(dir, `omega-${id}.json`)
  const checkpoint = await loadCheckpoint(path)
  // Omega masks tool failures in its persisted trace. Retain the original for the caller.
  let failure: { error: unknown } | undefined
  const { workflow, tools } = defineWorkflow({
    id,
    name: 'Alibi',
    steps: stages.map((stage, i) => {
      const name = `stage_${i + 1}`
      return toolStep(name, tool({
        name,
        description: stage.name,
        annotations: { idempotent: true },
        async execute() {
          try {
            await stage.run()
            return { completed: stage.name }
          } catch (error) {
            failure = { error }
            throw error
          }
        },
      }), {
        label: stage.name,
        // Include stage identity in Omega's graph fingerprint to reject reordered stages.
        config: { stageName: stage.name },
        arguments: {},
      })
    }),
  })
  const runtime = new OmegaRuntime()
  for (const definition of tools) runtime.tools.register(definition)
  const runner = new AgentWorkflowRunner({
    runtime,
    maxSupersteps: workflow.nodes.length,
    superstepBudget: 'per-invocation',
    durability: 'sync',
    journal: {
      runId: id,
      store: new FileOmegaDurableTaskJournalStore(join(dir, `omega-${id}.jsonl`)),
    },
    async onCheckpoint(snapshot) {
      const tmp = `${path}.${randomUUID()}.tmp`
      await writeFile(tmp, JSON.stringify(snapshot), { mode: 0o600, flush: true, flag: 'wx' })
      await rename(tmp, path)
    },
  })
  const input = { input: {}, sessionId: id }
  const result = checkpoint === undefined
    ? await runner.run(workflow, input)
    : await runner.resume(workflow, input, { checkpoint })
  if (failure) throw failure.error
  if (result.status !== 'succeeded') {
    throw new Error(`Omega workflow ${id} ${result.status}: ${result.steps.at(-1)?.error ?? result.statusReason ?? 'incomplete'}`)
  }
}
