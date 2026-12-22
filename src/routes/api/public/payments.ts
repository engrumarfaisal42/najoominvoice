import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { DayInput, Payment } from "@/lib/api-schemas/ledger";
import { customerNames, reconcileCustomer, sessionDb, toPayment, type PaymentRow } from "@/lib/mobileDb.server";

const COLUMNS = "id, customer_id, amount, payment_date, notes, sent_at, created_at";

export const Route = createFileRoute("/api/public/payments")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listPayments",
        // The newest 200 payments across all customers.
        output: z.object({ payments: z.array(Payment) }),
        handler: async ({ request }) => {
          const db = sessionDb(request);
          const { data, error } = await db
            .from("payments")
            .select(COLUMNS)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(200);
          if (error) throw error;
          const rows = (data ?? []) as PaymentRow[];
          const names = await customerNames(db, rows.map((r) => r.customer_id));
          return { payments: rows.map((r) => toPayment(r, names.get(r.customer_id) ?? "Unknown")) };
        },
      }),
      apiPost({
        name: "createPayment",
        input: z.object({
          customerId: z.uuid(),
          amount: z.number().positive().max(100_000_000),
          paymentDate: DayInput,
          notes: z.string().trim().max(500).optional(),
        }),
        // remainingDue and credit are the customer's account after this payment.
        output: z.object({
          payment: Payment,
          remainingDue: z.number(),
          credit: z.number(),
          invoicesPaid: z.number().int(),
        }),
        handler: async ({ input, request }) => {
          const db = sessionDb(request);
          const { data: customer, error: customerError } = await db
            .from("customers")
            .select("id, name")
            .eq("id", input.customerId)
            .maybeSingle();
          if (customerError) throw customerError;
          if (!customer) throw apiError(404, "Customer not found");
          const { data, error } = await db
            .from("payments")
            .insert({
              customer_id: input.customerId,
              amount: input.amount,
              payment_date: input.paymentDate,
              ...(input.notes ? { notes: input.notes } : {}),
            })
            .select(COLUMNS)
            .single();
          if (error) throw error;
          const account = await reconcileCustomer(db, input.customerId);
          return {
            payment: toPayment(data as PaymentRow, (customer as { name: string }).name),
            remainingDue: account.due,
            credit: account.credit,
            invoicesPaid: account.invoicesPaid,
          };
        },
      }),
    ),
  },
});
