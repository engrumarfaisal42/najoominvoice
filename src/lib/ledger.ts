// Account maths shared by the phone's routes. The rule: due = total invoices - total payments.

export function money(v: number): number {
  const r = Math.round(v * 100) / 100;
  return Math.abs(r) < 0.01 ? 0 : r;
}

export interface Balance {
  due: number;
  credit: number;
}

export function balanceOf(totalInvoices: number, totalPayments: number): Balance {
  const net = money(totalInvoices - totalPayments);
  return { due: net > 0 ? net : 0, credit: net < 0 ? Math.abs(net) : 0 };
}

// Payments settle invoices oldest first; an invoice counts as paid only when what is left covers it in full.
export function allocateFifo(
  invoicesOldestFirst: { id: string; amount: number }[],
  totalPayments: number,
): { paid: string[]; unpaid: string[] } {
  let available = totalPayments;
  const paid: string[] = [];
  const unpaid: string[] = [];
  for (const inv of invoicesOldestFirst) {
    if (available >= inv.amount) {
      paid.push(inv.id);
      available -= inv.amount;
    } else {
      unpaid.push(inv.id);
    }
  }
  return { paid, unpaid };
}
