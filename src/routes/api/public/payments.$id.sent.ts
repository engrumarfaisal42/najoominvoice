import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { Language } from "@/lib/api-schemas/ledger";
import { sessionDb } from "@/lib/mobileDb.server";

export const Route = createFileRoute("/api/public/payments/$id/sent")({
  server: {
    handlers: apiHandlers(
      // Records that the payment receipt was opened in WhatsApp.
      apiPost({
        name: "markPaymentSent",
        input: z.object({ id: z.uuid(), language: Language }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, request }) => {
          const { error } = await sessionDb(request)
            .from("payments")
            .update({ sent_at: new Date().toISOString(), language: input.language })
            .eq("id", input.id);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
