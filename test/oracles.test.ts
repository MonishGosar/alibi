import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

async function example(name: string) {
  const dir = new URL(`../examples/${name}/`, import.meta.url)
  const { expected } = await import(new URL('oracle.mjs', dir).href)
  const { solve } = await import(new URL('subject.mjs', dir).href)
  const { valid } = await import(new URL('validate.mjs', dir).href)
  return { expected, solve, valid, dir }
}

for (const name of ['bookings', 'settlements', 'shipping']) {
  test(`${name} accepts all supplied probes and agrees with the baseline answers`, async () => {
    const { valid, expected, solve, dir } = await example(name)
    for (const file of ['baseline.json', 'cases.json']) {
      const data = JSON.parse(await readFile(new URL(file, dir), 'utf8'))
      for (const row of data) {
        const original = structuredClone(row.input)
        assert.equal(valid(row.input), true, row.name)
        const answer = expected(row.input)
        assert.deepEqual(solve(row.input), answer, row.name)
        if (file === 'baseline.json') assert.deepEqual(answer, row.expected, row.name)
        assert.deepEqual(row.input, original, row.name)
      }
    }
    for (const value of [null, false, 1, '', [], {}]) assert.equal(valid(value), false)
  })
}

test('settlements retain signed credit, deduplicate by receipt ID and sort ASCII keys', async () => {
  const { expected, valid } = await example('settlements')
  const invoices = [{ id: 'a', cents: 300 }, { id: 'A', cents: 25 }, { id: '__proto__', cents: 40 }]
  const first = { id: 'p', invoiceId: 'a', cents: 175 }
  const second = { ...first, id: 'P' }
  const third = { id: 'constructor', invoiceId: '__proto__', cents: 17 }
  const balances = [
    { id: 'A', balanceCents: 25 }, { id: '__proto__', balanceCents: 23 }, { id: 'a', balanceCents: -50 },
  ]
  for (const rows of [invoices, invoices.toReversed()]) {
    for (const payments of [[first, second, third], [third, first, second, { ...first }], [second, first, first, third]]) {
      const input = { invoices: rows, payments }
      assert.equal(valid(input), true)
      assert.deepEqual(expected(input), balances)
    }
  }
})

test('settlement validation rejects ambiguous receipts, bad keys, malformed amounts and unsafe sums', async () => {
  const { valid, expected } = await example('settlements')
  const invoice = { id: 'A', cents: 100 }
  const invoices = [invoice, { ...invoice, id: 'B' }]
  const receipt = { id: 'p', invoiceId: 'A', cents: Number.MAX_SAFE_INTEGER }
  const replay = { invoices, payments: [receipt, { ...receipt }] }
  assert.equal(valid(replay), true)
  assert.equal(expected(replay)[0].balanceCents, 100 - Number.MAX_SAFE_INTEGER)
  for (const input of [
    { invoices, payments: {} }, { invoices: [null], payments: [] }, { ...replay, extra: 0 },
    { invoices: [invoice, invoice], payments: [] }, { invoices: [], payments: [receipt] },
    { invoices, payments: [receipt, { ...receipt, invoiceId: 'B' }] },
    { invoices, payments: [receipt, { ...receipt, cents: 1 }] },
    { invoices, payments: [receipt, { ...receipt, id: 'q', cents: 1 }] },
    ...[{ id: '' }, { id: '£' }, { id: 2 }, { extra: 1 }, { cents: 0 }, { cents: -1 },
      { cents: 1.5 }, { cents: '25' }, { cents: Number.MAX_SAFE_INTEGER + 1 }].flatMap(change => [
      { invoices: [{ ...invoice, ...change }], payments: [] },
      { invoices, payments: [{ ...receipt, ...change }] },
    ]),
  ]) assert.equal(valid(input), false, JSON.stringify(input))
})

test('booking availability agrees with interval intersection at both ends of the day', async () => {
  const { expected, valid } = await example('bookings')
  const times = [0, 1, 30, 31, 1439, 1440]
  const intervals = times.flatMap(start => times.filter(end => end > start).map(end => ({ room: 'Oak', start, end })))
  for (const request of intervals) {
    for (const slot of intervals) {
      const blocked = Math.max(request.start, slot.start) < Math.min(request.end, slot.end)
      const active = { ...slot, cancelled: false }
      const ignored = [{ ...request, cancelled: true }, { ...request, room: 'oak', cancelled: false }]
      for (const bookings of [[...ignored, active], [active, ...ignored]]) {
        const input = { request, bookings }
        assert.equal(valid(input), true)
        assert.equal(expected(input), !blocked, JSON.stringify(input))
      }
    }
  }
})

test('booking validation rejects malformed requests and bookings, including cancelled rows', async () => {
  const { valid } = await example('bookings')
  const request = { room: 'Oak', start: 1, end: 2 }
  for (const change of [
    { room: '' }, { room: 7 }, { start: -1 }, { start: 1.5 }, { end: 1 }, { end: 0 },
    { end: 1441 }, { end: '2' }, { end: 2.5 }, { extra: true },
  ]) {
    assert.equal(valid({ request: { ...request, ...change }, bookings: [] }), false)
    assert.equal(valid({ request, bookings: [{ ...request, ...change, cancelled: true }] }), false)
  }
  for (const bookings of [null, {}, [null], [request], [{ ...request, cancelled: 0 }]]) {
    assert.equal(valid({ request, bookings }), false)
  }
  assert.equal(valid({ request, bookings: [], extra: 0 }), false)
})
