import { isDeepStrictEqual as same } from 'node:util';
import type { Check } from './types.js';

type Neighbor = { input: unknown; path: string };
type Batch = (values: unknown[]) => unknown[];

// Probe the contract near each integer, rebuilding only the changed path.
// Neighbors inform selection and never count as submitted assertions.
export function neighbors(input: unknown, limit: number): Neighbor[] {
  const result: Neighbor[] = [];

  function visit(value: unknown, path: string, rebuild: (x: unknown) => unknown): void {
    if (result.length >= limit) {
      return;
    }

    if (typeof value === 'number' && Number.isSafeInteger(value)) {
      for (const step of [-1, 1]) {
        const newValue = value + step;
        if (result.length < limit && Number.isSafeInteger(newValue)) {
          result.push({
            input: rebuild(newValue),
            path
          });
        }
      }
    } else if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        const item = value[i];
        visit(item, path + '[]', x => rebuild(value.with(i, x)));
        if (result.length >= limit) break;
      }
    } else if (typeof value === 'object' && value !== null) {
      for (const [key, field] of Object.entries(value)) {
        visit(field, path + '.' + key, x => rebuild({...value, [key]: x}));
        if (result.length >= limit) break;
      }
    }
  }

  visit(input, '$', x => x);

  return result;
}

export function sensitivities(checks: Check[], valid: Batch, oracle: Batch): Set<string>[] {
  const result = checks.map(() => new Set<string>());
  const rows = checks.flatMap((check, index) =>
    neighbors(check.input, 32).map(neighbor => ({index, ...neighbor}))
  );

  const sliceSize = 128;
  for (let i = 0; i < rows.length; i += sliceSize) {
    const slice = rows.slice(i, i + sliceSize);
    const mask = valid(slice.map(r => r.input));
    const accepted = slice.filter((_, j) => mask[j] === true);
    if (!accepted.length) continue;
    const answers = oracle(accepted.map(r => r.input));
    accepted.forEach(({index, path}, j) => {
      const before = checks[index].expected;
      const after = answers[j];
      if (same(before, after)) return;
      const kind = typeof before === 'number' && typeof after === 'number'
        ? (after > before ? 'up' : 'down') : 'change';
      result[index].add('edge:' + path + ':' + kind);
    });
  }
  return result;
}
