import { test } from 'node:test';
import assert from 'node:assert/strict';
import { neighbors, sensitivities } from '../src/edges.js';
import { features } from '../src/features.js';
import { choose } from '../src/selection.js';

test('existing coverage and new mutant gains outrank novelty', () => {
  const kills = [new Set([1, 2]), new Set([1, 2]), new Set([3, 4]), new Set([4])];
  const facts = [new Set(['base']), new Set(['novel']), new Set(['base']), new Set(['shared'])];
  const costs = [10, 20, 30, 40];
  assert.deepEqual(choose(kills, facts, costs, 1, 1), [2]);
  assert.deepEqual(choose(kills, facts, costs, 1, 2), [2, 1]);
});

test('rare fact outranks a common one and a repeated fact loses its bonus', () => {
  const kills = Array.from({length: 4}, () => new Set<number>());
  const facts = [new Set(['common']), new Set(['common']), new Set(['rare']), new Set(['common', 'rare'])];
  const costs = [10, 20, 30, 40];
  assert.deepEqual(choose(kills, facts, costs, 0, 2), [3, 0]);
  assert.deepEqual(choose(kills.slice(0,3), facts.slice(0,3), costs.slice(0,3), 0, 2), [2, 0]);
});

test('zero or oversized budget never duplicates a test', () => {
  const kills = [new Set([1]), new Set([1]), new Set([1]), new Set([1])];
  const facts = kills.map(() => new Set<string>());
  const costs = [1, 4, 2, 2];
  assert.deepEqual(choose(kills, facts, costs, 1, 0), []);
  assert.deepEqual(choose(kills, facts, costs, 1, 10), [2, 3, 1]);
  assert.deepEqual(choose([], [], [], 0, 6), []);
});

test('neighbors rebuild nested inputs, respect odd limits and skip unsafe integers', () => {
  const input = { a: [{ n: 10, flag: true }], b: 4 };
  assert.deepEqual(neighbors(input, 3), [
    {path:'$.a[].n', input:{a:[{n:9, flag:true}], b:4}},
    {path:'$.a[].n', input:{a:[{n:11, flag:true}], b:4}},
    {path:'$.b', input:{a:[{n:10, flag:true}], b:3}},
  ]);
  assert.equal(input.a[0].n,10);
  assert.deepEqual(neighbors(Number.MAX_SAFE_INTEGER,2),[{path:'$',input:Number.MAX_SAFE_INTEGER-1}]);
  assert.deepEqual(neighbors([null,'x',1.1],2),[]);
  assert.deepEqual(neighbors(4,0),[]);
});

test('only valid neighbors go to the oracle, maintaining alignment across batches', () => {
  const checks = Array.from({length: 130}, (_, i) => ({name:String(i), input:i, expected:i}));
  const seen: unknown[] = [];
  const facts = sensitivities(checks,
    inputs => inputs.map(n => Number(n) >= 0 && Number(n) % 2 === 0),
    inputs => { seen.push(...inputs); return inputs; });
  assert.equal(seen.length, 130);
  assert.ok(seen.every(n => Number(n) >= 0 && Number(n) % 2 === 0));
  for (const [i, row] of facts.entries()) {
    assert.deepEqual(row, new Set(i % 2 === 0 ? [] : ['edge:$:up','edge:$:down']));
  }
  const absent = sensitivities(checks, xs => xs.map(()=>false), () => assert.fail('invalid inputs reached oracle'));
  assert.ok(absent.every(row => row.size === 0));
});

test('a discrete toggle is different from a plateau', () => {
  const checks = [0,10].map(input => ({name:'threshold',input,expected:true}));
  const facts = sensitivities(checks, xs => xs.map(()=>true), xs => xs.map(n=> Number(n) >= 0));
  assert.deepEqual(facts, [new Set(['edge:$:change']),new Set()]);
});

test('joint comparisons distinguish containment and simple overlap without value or label matching', () => {
  const row = (left:number, right:number, tag:string) => ({left,right,tag});
  const profile = (other: unknown, name='a') => features({
    name, input:{window:row(10,20,'x'), spans:[other]}, expected:true,
  });
  assert.deepEqual(profile(row(11,19,'x')), profile(row(12,18,'x'),'b'));
  assert.notDeepEqual(profile(row(11,19,'x')), profile(row(11,23,'x')));
  assert.notDeepEqual(profile(row(11,19,'x')), profile(row(11,19,'y')));
  assert.deepEqual(profile({tag:null}), profile({tag:{}}));
});
