import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { detectionRate } from '../src/metrics.js'

test('report expresses zero detections, no evidence and rounded fractions distinctly',()=>{
  assert.equal(detectionRate(0,3),'0%')
  assert.equal(detectionRate(0,0),'—')
  assert.equal(detectionRate(2,3),'67%')
  assert.equal(detectionRate(NaN,3),'—')
})
