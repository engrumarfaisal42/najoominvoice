import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { Language } from "@/lib/api-schemas/ledger";
import { sessionDb } from "@/lib/mobileDb.server";

export const Route = createFileRoute("/api/public/invoices/$id/sent")({
  server: {
    handlers: apiHandlers(
      // Records that the invoice message was opened in WhatsApp. A paid invoice stays paid.
      apiPost({
        name: "markInvoiceSent",
        input: z.object({ id: z.uuid(), language: Language }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, request }) => {
          const db = sessionDb(request);
          const sentAt = new Date().toISOString();
          const { error } = await db
            .from("invoices")
            .update({ sent_at: sentAt, language: input.language })
            .eq("id", input.id);
          if (error) throw error;
          const { error: statusError } = await db
            .from("invoices")
            .update({ status: "sent" })
            .eq("id", input.id)
            .eq("status", "pending");
          if (statusError) throw statusError;
          return { ok: true };
        },
      }),
    ),
  },
});
