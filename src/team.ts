import { agent, createOmega, defineTeam, messageToText, type ModelProvider } from '@future-agi/omega-core'

const team = defineTeam({
  name: 'Alibi test design',
  handoff: 'input-and-previous',
  agents: [
    agent({
      id: 'planner', name: 'Planner', model: 'tirion', tools: [],
      instructions: 'You are a test planner. Suggest one valid edge case the example misses. ' +
        'Give concrete values in one short sentence. No reasoning or Markdown.',
    }),
    agent({
      id: 'builder', name: 'Builder', model: 'tirion', tools: [],
      instructions: 'You are a test builder. Apply the planner’s idea to make ONE NEW valid input. ' +
        'Match the example’s fields and types. Return only a JSON object with keys "name" ' +
        '(short test title) and "input" (the new input). Start with {. No expected output, reasoning or Markdown.',
    }),
  ],
})

export async function consult(
  contract: string,
  example: unknown,
  complete: (agent: string, prompt: string) => Promise<string>,
): Promise<string> {
  const tirion: ModelProvider = {
    id: 'tirion',
    supports: ['text'],
    async generate({ agent, messages }) {
      const shape = JSON.stringify({ name:'Test', input:example })
      const assignment = agent.id==='builder'
        ? 'Use this JSON template: '+shape+' . Change the values. The "input" MUST be a JSON object with the exact fields in the template. No prose. Return only JSON.'
        : 'Give one edge case using valid field values. Follow the contract strictly.'
      const prompt = messages.map(messageToText).join('\n\n') + '\n' + assignment + '\n/no_think'
      return { content: await complete(agent.id, prompt) }
    },
  }
  const app = createOmega({ providers: [tirion] })
  const request = `Contract\n${contract}\n\nExample input\n${JSON.stringify(example)}`
  const result = await app.runWorkflow(team, request)
  if (result.status !== 'succeeded' || typeof result.output !== 'string') {
    throw new Error(result.steps.at(-1)?.error ?? 'Omega team did not return a test case')
  }
  return result.output
}
