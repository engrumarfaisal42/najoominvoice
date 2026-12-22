import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { runInvoiceExtraction, type ExtractInvoiceResult } from "./extractInvoice.server";
import { createSessionClient } from "./supabaseServer.server";

export type { ExtractInvoiceResult };

const InputSchema = z.object({
  imageBase64: z.string().min(1).max(8_000_000),
  sessionToken: z.string().min(1).max(200),
});

export const extractInvoice = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }): Promise<ExtractInvoiceResult> => {
    try {
      const supabase = createSessionClient(data.sessionToken);
      const { data: session, error: sessionError } = await supabase
        .from("admin_session")
        .select("id")
        .eq("session_token", data.sessionToken)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();

      if (sessionError || !session) {
        return { success: false, error: "Invalid or expired session" };
      }
      return await runInvoiceExtraction(data.imageBase64);
    } catch (error) {
      console.error("Extract invoice error:", error);
      return { success: false, error: "Failed to extract invoice data" };
    }
  });
