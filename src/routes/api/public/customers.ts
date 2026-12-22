import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Customer } from "@/lib/api-schemas/ledger";
import { money } from "@/lib/ledger";
import { accountsByCustomer, sessionDb, toCustomer, type CustomerRow } from "@/lib/mobileDb.server";
import { formatSaudiPhone, validateSaudiPhone } from "@/lib/phoneFormat";

export const Route = createFileRoute("/api/public/customers")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listCustomers",
        output: z.object({ customers: z.array(Customer), totalOutstanding: z.number() }),
        handler: async ({ request }) => {
          const db = sessionDb(request);
          const rows: CustomerRow[] = [];
          for (;;) {
            const { data, error } = await db
              .from("customers")
              .select("id, name, name_ar, phone")
              .order("name", { ascending: true })
              .order("id", { ascending: true })
              .range(rows.length, rows.length + 999);
            if (error) throw error;
            const batch = (data ?? []) as CustomerRow[];
            rows.push(...batch);
            if (batch.length < 1000) break;
          }
          const accounts = await accountsByCustomer(db);
          const customers = rows.map((row) => toCustomer(row, accounts.get(row.id)));
          const net = customers.reduce((s, c) => s + c.due - c.credit, 0);
          return { customers, totalOutstanding: money(Math.max(0, net)) };
        },
      }),
      apiPost({
        name: "createCustomer",
        input: z.object({
          name: z.string().trim().min(1).max(120),
          nameAr: z.string().trim().max(120).optional(),
          phone: z.string().trim().min(1).max(30),
        }),
        output: Customer,
        handler: async ({ input, request }) => {
          if (!validateSaudiPhone(input.phone)) throw apiError(400, "Enter a Saudi mobile number, like 05X XXX XXXX");
          const { data, error } = await sessionDb(request)
            .from("customers")
            .insert({
              name: input.name,
              phone: `+${formatSaudiPhone(input.phone)}`,
              ...(input.nameAr ? { name_ar: input.nameAr } : {}),
            })
            .select("id, name, name_ar, phone")
            .single();
          if (error) throw error;
          return toCustomer(data as CustomerRow);
        },
      }),
    ),
  },
});
