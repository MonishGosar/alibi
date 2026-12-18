function fields(row, names) {
  return row !== null && typeof row === 'object' && !Array.isArray(row)
    && Object.keys(row).length === names.length && names.every(name => Object.hasOwn(row, name));
}

function amountRow(row, keys) {
  return fields(row, keys) && typeof row.id === 'string' && /^\p{ASCII}+$/u.test(row.id)
    && Number.isSafeInteger(row.cents) && row.cents > 0;
}

export function valid(input) {
  if (!fields(input, ['invoices', 'payments'])) return false;
  if (!Array.isArray(input.invoices) || !Array.isArray(input.payments)) return false;

  const totals = new Map();
  for (const invoice of input.invoices) {
    if (!amountRow(invoice, ['id', 'cents']) || totals.has(invoice.id)) return false;
    totals.set(invoice.id, 0);
  }

  const receipts = new Map();
  for (const row of input.payments) {
    if (!amountRow(row, ['id', 'invoiceId', 'cents']) || !totals.has(row.invoiceId)) return false;
    const prior = receipts.get(row.id);
    if (prior) {
      if (prior.invoiceId !== row.invoiceId || prior.cents !== row.cents) return false;
      continue;
    }
    const cents = totals.get(row.invoiceId) + row.cents;
    if (!Number.isSafeInteger(cents)) return false;
    totals.set(row.invoiceId, cents);
    receipts.set(row.id, row);
  }
  return true;
}
