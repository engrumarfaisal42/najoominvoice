import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { Customer, Invoice, Payment } from "@/lib/api-schemas/ledger";
import {
  accountsByCustomer,
  sessionDb,
  toCustomer,
  toInvoice,
  toPayment,
  type CustomerRow,
  type InvoiceRow,
  type PaymentRow,
} from "@/lib/mobileDb.server";

export const Route = createFileRoute("/api/public/customers/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getCustomer",
        input: z.object({ id: z.uuid() }),
        // The newest 200 invoices and payments; the balance counts every one.
        output: z.object({ customer: Customer, invoices: z.array(Invoice), payments: z.array(Payment) }),
        handler: async ({ input, request }) => {
          const db = sessionDb(request);
          const { data: row, error } = await db
            .from("customers")
            .select("id, name, name_ar, phone")
            .eq("id", input.id)
            .maybeSingle();
          if (error) throw error;
          if (!row) throw apiError(404, "Customer not found");
          const customerRow = row as CustomerRow;
          const [accounts, inv, pay] = await Promise.all([
            accountsByCustomer(db, input.id),
            db
              .from("invoices")
              .select("id, customer_id, invoice_number, invoice_date, amount, status, image_url, sent_at, created_at")
              .eq("customer_id", input.id)
              .order("created_at", { ascending: false })
              .order("id", { ascending: false })
              .limit(200),
            db
              .from("payments")
              .select("id, customer_id, amount, payment_date, notes, sent_at, created_at")
              .eq("customer_id", input.id)
              .order("created_at", { ascending: false })
              .order("id", { ascending: false })
              .limit(200),
          ]);
          if (inv.error) throw inv.error;
          if (pay.error) throw pay.error;
          return {
            customer: toCustomer(customerRow, accounts.get(input.id)),
            invoices: ((inv.data ?? []) as InvoiceRow[]).map((r) => toInvoice(r, customerRow.name)),
            payments: ((pay.data ?? []) as PaymentRow[]).map((r) => toPayment(r, customerRow.name)),
          };
        },
      }),
    ),
  },
});
