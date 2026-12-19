// Discovery coverage always wins. Only ties are broken by rare, as-yet
// unseen behaviors, then by the smaller witness and finally by input order.
export function choose(
  failures: Set<number>[], facts: Set<string>[], costs: number[], base: number, budget: number,
): number[] {
  if (budget <= 0) return [];

  // Each behavior contributes one vote, divided among its witnesses.
  const factFreq = new Map<string, number>();
  for (const row of facts) {
    for (const fact of row) {
      factFreq.set(fact, (factFreq.get(fact) || 0) + 1);
    }
  }

  const result: number[] = [];
  const usedIndices = new Set<number>();
  const usedFailures = new Set<number>();
  const usedFacts = new Set<string>();

  function cover(i: number) {
    usedIndices.add(i);
    for (const failure of failures[i]) usedFailures.add(failure);
    for (const fact of facts[i]) usedFacts.add(fact);
  }
  for (let i = 0; i < base; i++) cover(i);

  while (result.length < budget) {
    const candidates = failures.map((set, i) => {
      if (usedIndices.has(i)) return null;
      const kills = Array.from(set).filter(id => !usedFailures.has(id)).length;
      const novelty = Array.from(facts[i]).reduce((sum, key) => {
        const freq = factFreq.get(key);
        if (freq && !usedFacts.has(key)) return sum + 1 / freq;
        return sum;
      }, 0);
      return { i, kills, novelty, cost: costs[i] };
    }).filter(c => c !== null);

    if (candidates.length === 0) break;

    candidates.sort((a, b) => {
      if (a.kills !== b.kills) return b.kills - a.kills;
      if (a.novelty !== b.novelty) return b.novelty - a.novelty;
      if (a.cost !== b.cost) return a.cost - b.cost;
      return a.i - b.i;
    });

    const winner = candidates[0];
    result.push(winner.i);
    cover(winner.i);
  }
  return result;
}
