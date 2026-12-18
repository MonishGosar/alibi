// Apply distinct receipts directly to integer balances, independent of row order.
export function expected(input) {
  const balances = Object.fromEntries(input.invoices.map(i => [i.id, BigInt(i.cents)]));
  const receipts = Object.fromEntries(input.payments.map(p => [p.id, p]));
  for (const receipt of Object.values(receipts)) {
    balances[receipt.invoiceId] -= BigInt(receipt.cents);
  }
  return Object.keys(balances).sort().map(id => ({ id, balanceCents: Number(balances[id]) }));
}
