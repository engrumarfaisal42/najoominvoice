import { apiError } from "./api-route";
import { allocateFifo, balanceOf, money } from "./ledger";
import { bearerToken } from "./supabase-auth-api.server";
import { createSessionClient } from "./supabaseServer.server";

export type Db = ReturnType<typeof createSessionClient>;

// The database client for a phone call: access is decided by the admin-session policies, which read the
// session token from the x-session-token header.
export function sessionDb(request: Request): Db {
  const token = bearerToken(request);
  if (!token) throw apiError(401, "Sign-in required");
  return createSessionClient(token);
}

export interface CustomerRow {
  id: string;
  name: string;
  name_ar: string | null;
  phone: string;
}
export interface InvoiceRow {
  id: string;
  customer_id: string;
  invoice_number: string;
  invoice_date: string;
  amount: number | string;
  status: string;
  image_url: string | null;
  sent_at: string | null;
  created_at: string;
}
export interface PaymentRow {
  id: string;
  customer_id: string;
  amount: number | string;
  payment_date: string;
  notes: string | null;
  sent_at: string | null;
  created_at: string;
}

const PAGE = 1000;

// Reads every matching row, a page at a time, because one answer holds at most 1,000 rows.
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < PAGE) return rows;
  }
}

type Slim = { id: string; customer_id: string; amount: number | string };

export function allInvoiceAmounts(db: Db, customerId?: string) {
  return readAll<Slim & { status: string; invoice_date: string }>((from, to) => {
    let q = db.from("invoices").select("id, customer_id, amount, status, invoice_date");
    if (customerId) q = q.eq("customer_id", customerId);
    return q.order("invoice_date", { ascending: true }).order("id", { ascending: true }).range(from, to);
  });
}

export function allPaymentAmounts(db: Db, customerId?: string) {
  return readAll<Slim>((from, to) => {
    let q = db.from("payments").select("id, customer_id, amount");
    if (customerId) q = q.eq("customer_id", customerId);
    return q.order("id", { ascending: true }).range(from, to);
  });
}

export interface CustomerAccount {
  due: number;
  credit: number;
  unpaidCount: number;
  oldestUnpaidDate: string | null;
}

export async function accountsByCustomer(db: Db, customerId?: string): Promise<Map<string, CustomerAccount>> {
  const [invoices, payments] = await Promise.all([allInvoiceAmounts(db, customerId), allPaymentAmounts(db, customerId)]);
  const totals = new Map<string, { inv: number; pay: number; unpaid: number; oldest: string | null }>();
  const slot = (id: string) => {
    let t = totals.get(id);
    if (!t) totals.set(id, (t = { inv: 0, pay: 0, unpaid: 0, oldest: null }));
    return t;
  };
  for (const inv of invoices) {
    const t = slot(inv.customer_id);
    t.inv += Number(inv.amount);
    if (inv.status !== "paid") {
      t.unpaid += 1;
      if (!t.oldest || inv.invoice_date < t.oldest) t.oldest = inv.invoice_date;
    }
  }
  for (const pay of payments) slot(pay.customer_id).pay += Number(pay.amount);
  const out = new Map<string, CustomerAccount>();
  for (const [id, t] of totals) {
    out.set(id, { ...balanceOf(t.inv, t.pay), unpaidCount: t.unpaid, oldestUnpaidDate: t.oldest });
  }
  return out;
}

export const EMPTY_ACCOUNT: CustomerAccount = { due: 0, credit: 0, unpaidCount: 0, oldestUnpaidDate: null };

export function toCustomer(row: CustomerRow, account: CustomerAccount = EMPTY_ACCOUNT) {
  return { id: row.id, name: row.name, nameAr: row.name_ar, phone: row.phone, ...account };
}

export function toInvoice(row: InvoiceRow, customerName: string) {
  const status = ["pending", "sent", "paid", "objected"].includes(row.status) ? row.status : "pending";
  return {
    id: row.id,
    customerId: row.customer_id,
    customerName,
    invoiceNumber: row.invoice_number,
    invoiceDate: row.invoice_date,
    amount: money(Number(row.amount)),
    status: status as "pending" | "sent" | "paid" | "objected",
    imageUrl: row.image_url || null,
    sentAt: row.sent_at ? new Date(row.sent_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function toPayment(row: PaymentRow, customerName: string) {
  return {
    id: row.id,
    customerId: row.customer_id,
    customerName,
    amount: money(Number(row.amount)),
    paymentDate: row.payment_date,
    notes: row.notes,
    sentAt: row.sent_at ? new Date(row.sent_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

// After an invoice or a payment is saved: mark invoices paid oldest first and store any credit left over.
export async function reconcileCustomer(db: Db, customerId: string) {
  const [invoices, payments] = await Promise.all([allInvoiceAmounts(db, customerId), allPaymentAmounts(db, customerId)]);
  const totalInvoices = invoices.reduce((s, i) => s + Number(i.amount), 0);
  const totalPayments = payments.reduce((s, p) => s + Number(p.amount), 0);
  const { due, credit } = balanceOf(totalInvoices, totalPayments);
  const { paid, unpaid } = allocateFifo(
    invoices.map((i) => ({ id: i.id, amount: Number(i.amount) })),
    totalPayments,
  );
  // Only the invoices whose state changes are written, a batch at a time so the request stays short.
  const statusOf = new Map(invoices.map((i) => [i.id, i.status]));
  const newlyPaid = paid.filter((id) => statusOf.get(id) !== "paid");
  const noLongerPaid = unpaid.filter((id) => statusOf.get(id) === "paid");
  for (let i = 0; i < newlyPaid.length; i += 100) {
    const { error } = await db.from("invoices").update({ status: "paid" }).in("id", newlyPaid.slice(i, i + 100));
    if (error) throw error;
  }
  for (let i = 0; i < noLongerPaid.length; i += 100) {
    const { error } = await db.from("invoices").update({ status: "sent" }).in("id", noLongerPaid.slice(i, i + 100));
    if (error) throw error;
  }
  const { error } = await db.from("customers").update({ credit_balance: credit }).eq("id", customerId);
  if (error) throw error;
  return { due, credit, invoicesPaid: newlyPaid.length, paidIds: paid };
}

export async function customerNames(db: Db, ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const unique = [...new Set(ids)];
  for (let i = 0; i < unique.length; i += 200) {
    const { data, error } = await db.from("customers").select("id, name").in("id", unique.slice(i, i + 200));
    if (error) throw error;
    for (const row of (data ?? []) as { id: string; name: string }[]) names.set(row.id, row.name);
  }
  return names;
}
