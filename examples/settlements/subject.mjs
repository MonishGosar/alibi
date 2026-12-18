export function solve(input) {
  const { invoices, payments } = input;
  const seen = new Set();
  const paid = new Map();
  for (const { id, invoiceId, cents } of payments) {
    if (seen.has(id)) continue;
    seen.add(id);
    paid.set(invoiceId, (paid.get(invoiceId) ?? 0) + cents);
  }

  const rows = invoices.map(({ id, cents }) => {
    const received = paid.get(id) ?? 0;
    return { id, balanceCents: cents - received };
  });
  return rows.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
