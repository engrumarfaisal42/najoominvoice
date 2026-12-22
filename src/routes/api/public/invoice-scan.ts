import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { runInvoiceExtraction } from "@/lib/extractInvoice.server";

export const Route = createFileRoute("/api/public/invoice-scan")({
  server: {
    handlers: apiHandlers(
      // Reads the invoice number, date and total off a photo. Empty strings mean the field was not found.
      apiPost({
        name: "scanInvoicePhoto",
        input: z.object({ imageBase64: z.string().min(1).max(4_000_000) }),
        output: z.object({ invoiceNumber: z.string(), invoiceDate: z.string(), amount: z.string() }),
        handler: async ({ input }) => {
          const result = await runInvoiceExtraction(input.imageBase64);
          if (!result.success || !result.data) throw apiError(502, result.error ?? "The photo could not be read");
          return {
            invoiceNumber: result.data.invoice_number,
            invoiceDate: result.data.invoice_date,
            amount: result.data.amount,
          };
        },
      }),
    ),
  },
});
