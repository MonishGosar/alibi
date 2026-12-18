# Invoice settlement

`solve({ invoices, payments })` returns one `{ id, balanceCents }` per invoice, sorted by invoice ID in ascending ASCII order. Either input list may arrive in any order.

Each invoice has a unique `id` and an amount in `cents`. Each payment has an immutable `id`, an `invoiceId` referencing an invoice, and an amount in `cents`. Use exactly the fields shown. IDs are nonempty, case-sensitive ASCII strings. Amounts are positive safe integers. Each invoice’s total payments after deduplication must also be a safe integer.

Subtract the payments linked to each invoice from its original amount. Each repeated payment ID must always have identical invoiceId and cents. Count each payment ID once, even if an identical row arrives again later. Different IDs count separately even when amounts match. Include unpaid invoices and preserve negative balances as credit.
