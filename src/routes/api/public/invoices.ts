import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { DayInput, Invoice } from "@/lib/api-schemas/ledger";
import { customerNames, reconcileCustomer, sessionDb, toInvoice, type InvoiceRow } from "@/lib/mobileDb.server";

const COLUMNS = "id, customer_id, invoice_number, invoice_date, amount, status, image_url, sent_at, created_at";

export const Route = createFileRoute("/api/public/invoices")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listInvoices",
        // The newest 200 invoices across all customers.
        output: z.object({ invoices: z.array(Invoice) }),
        handler: async ({ request }) => {
          const db = sessionDb(request);
          const { data, error } = await db
            .from("invoices")
            .select(COLUMNS)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(200);
          if (error) throw error;
          const rows = (data ?? []) as InvoiceRow[];
          const names = await customerNames(db, rows.map((r) => r.customer_id));
          return { invoices: rows.map((r) => toInvoice(r, names.get(r.customer_id) ?? "Unknown")) };
        },
      }),
      apiPost({
        name: "createInvoice",
        input: z.object({
          customerId: z.uuid(),
          invoiceNumber: z.string().trim().min(1).max(80),
          invoiceDate: DayInput,
          amount: z.number().positive().max(100_000_000),
          // A JPEG photo of the paper invoice, base64 without the data: prefix.
          imageBase64: z.string().max(4_000_000).optional(),
        }),
        // totalDue and credit are the customer's account after this invoice.
        output: z.object({ invoice: Invoice, totalDue: z.number(), credit: z.number() }),
        handler: async ({ input, request }) => {
          const db = sessionDb(request);
          const { data: customer, error: customerError } = await db
            .from("customers")
            .select("id, name")
            .eq("id", input.customerId)
            .maybeSingle();
          if (customerError) throw customerError;
          if (!customer) throw apiError(404, "Customer not found");

          let imageUrl = "";
          if (input.imageBase64) {
            const bytes = Uint8Array.from(atob(input.imageBase64), (c) => c.charCodeAt(0));
            const path = `${input.customerId}/${Date.now()}_${crypto.randomUUID().slice(0, 8)}.jpg`;
            const { error: uploadError } = await db.storage
              .from("invoices")
              .upload(path, bytes, { contentType: "image/jpeg" });
            if (uploadError) {
              console.error("[api] createInvoice: photo upload failed", uploadError);
              throw apiError(502, "The photo could not be saved");
            }
            imageUrl = db.storage.from("invoices").getPublicUrl(path).data.publicUrl;
          }

          const { data, error } = await db
            .from("invoices")
            .insert({
              customer_id: input.customerId,
              invoice_number: input.invoiceNumber,
              invoice_date: input.invoiceDate,
              amount: input.amount,
              image_url: imageUrl,
            })
            .select(COLUMNS)
            .single();
          if (error) throw error;
          const row = data as InvoiceRow;
          // Any credit the customer already holds settles this invoice, oldest invoices first.
          const account = await reconcileCustomer(db, input.customerId);
          if (account.paidIds.includes(row.id)) row.status = "paid";
          return {
            invoice: toInvoice(row, (customer as { name: string }).name),
            totalDue: account.due,
            credit: account.credit,
          };
        },
      }),
    ),
  },
});
