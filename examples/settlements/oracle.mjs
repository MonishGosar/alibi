// Apply distinct receipts directly to integer balances, independent of row order.
export function expected(input) {
  const balances = Object.fromEntries(input.invoices.map(i => [i.id, BigInt(i.cents)]));
  const receipts = Object.fromEntries(input.payments.map(p => [p.id, p]));
  for (const receipt of Object.values(receipts)) {
    balances[receipt.invoiceId] -= BigInt(receipt.cents);
  }
  // The contract requires ASCII order, including punctuation and case.
  const ascii = (left, right) => Number(left > right) - Number(left < right);
  return Object.keys(balances).sort(ascii).map(id => ({ id, balanceCents: Number(balances[id]) }));
}
