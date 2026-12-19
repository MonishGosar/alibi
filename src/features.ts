import type { Check } from './types.js';

type Fields = Record<string, unknown>;

// A set of independent comparisons loses co-occurrence. Compare matching
// fields jointly on each pair of rows, pooling paths across array indices.
export function features(check: Check): Set<string> {
  const records: Array<{value: Fields; path: string}> = [];
  const facts = new Set<string>();

  function collectRecords(value: unknown, path: string, input: boolean): void {
    if (typeof value === 'number') facts.add(path + '#sign' + Math.sign(value));
    if (typeof value === 'boolean') facts.add(path + '#' + value);
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      for (const item of value) collectRecords(item, path+'[]', input);
      return;
    }
    if (input && records.length < 32) records.push({value: value as Fields, path});
    for (const [key, field] of Object.entries(value)) {
      collectRecords(field, path + '.' + key, input);
    }
  }

  collectRecords(check.input, 'in', true);
  collectRecords(check.expected, 'out', false);
  for (let i = 0; i < records.length; i++) {
    for (let j = i + 1; j < records.length; j++) {
      const left = records[i];
      const right = records[j];
      const fields = relation(left.value, right.value);
      if (fields.length) facts.add(JSON.stringify([left.path, right.path, fields]));
    }
  }
  return facts;
}

function relation(a: Record<string, unknown>, b: Record<string, unknown>): string[] {
  const result: string[] = [];
  const keys = Object.keys(a).sort((x, y) => x.localeCompare(y, 'en'));
  for (const key of keys) {
    if (!Object.hasOwn(b, key)) continue;
    const aValue = a[key];
    const bValue = b[key];
    if (typeof aValue === 'number' && typeof bValue === 'number') {
      if (aValue < bValue) result.push(`${key}<`);
      else if (aValue > bValue) result.push(`${key}>`);
      else result.push(`${key}=`);
    } else if ((typeof aValue === 'string' || typeof aValue === 'boolean') && typeof aValue === typeof bValue) {
      if (aValue === bValue) result.push(`${key}=`);
      else result.push(`${key}!=`);
    }
  }
  return result;
}
