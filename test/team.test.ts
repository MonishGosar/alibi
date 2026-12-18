import assert from 'node:assert/strict'
import { test } from 'node:test'
import { consult } from '../src/team.js'

test('Omega gives the builder the original input and the planner’s answer', async () => {
  const contract = 'Quantity must be a nonnegative integer.'
  const example = { quantity: 2 }
  const idea = 'Test the lower bound of zero.'
  const answer = '{"name":"Empty order","input":{"quantity":0}}'
  const calls: string[] = []
  const output = await consult(contract, example, async (agent, prompt) => {
    calls.push(agent)
    assert.ok(prompt.includes(contract))
    assert.ok(prompt.includes(JSON.stringify(example)))
    assert.ok(prompt.endsWith('/no_think'))
    if (agent === 'planner') {
      assert.match(prompt, /edge case/)
      return idea
    }
    assert.ok(prompt.includes(idea))
    assert.match(prompt, /"name".*"input"/)
    return answer
  })
  assert.deepEqual(calls, ['planner', 'builder'])
  assert.equal(output, answer)
})

test('a failed planner stops the team before the builder runs', async () => {
  const calls: string[] = []
  await assert.rejects(consult('Contract', {}, async agent => {
    calls.push(agent)
    throw new Error('Tirion unavailable')
  }), /Tirion unavailable/)
  assert.deepEqual(calls, ['planner'])
})
