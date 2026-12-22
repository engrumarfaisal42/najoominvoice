import { GatewayError, PaymentRequiredError, RateLimitError, streamChatCompletion } from "@lovable.dev/ai-gateway";

export type ExtractedInvoice = { invoice_date: string; invoice_number: string; amount: string };
export type ExtractInvoiceResult = { success: boolean; data?: ExtractedInvoice; error?: string };

const SYSTEM_PROMPT = `You are an invoice data extraction assistant. Extract the following information from the invoice image:
1. Invoice date (in YYYY-MM-DD format)
2. Invoice number. Saudi invoices are often bilingual. Look for labels like "رقم الفاتورة", "فاتورة رقم", "رقم الفاتورة الضريبية", "Invoice No", "Invoice #", "Bill No", "Inv No", "Receipt No", "رقم الإيصال", "رقم الحركة" (transaction number — treat this as the invoice number), "رقم العملية", "رقم الطلب", "رقم السند", "Transaction No", "Trans No", "Order No". If several appear, prefer رقم الفاتورة, otherwise use رقم الحركة. Return the number/code next to that label exactly as printed (convert Arabic-Indic digits ٠١٢٣٤٥٦٧٨٩ to 0-9). Do NOT return the VAT/tax registration number (15 digits starting with 3), CR number, or phone number.
3. Total amount (just the number, without currency symbol)

Return ONLY a JSON object with these exact keys: invoice_date, invoice_number, amount
If you cannot find a field, use an empty string for that field.
Do not include any other text, markdown, or explanation - just the JSON object.`;

// Reads date, number and total off a photo of an invoice. The caller checks the session first.
export async function runInvoiceExtraction(imageBase64: string): Promise<ExtractInvoiceResult> {
  let content = "";
  try {
    const stream = await streamChatCompletion({
      model: "google/gemini-3.8-flash",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            { type: "text", text: "Extract the invoice date, invoice number, and total amount from this invoice image." },
            { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
          ],
        },
      ],
      max_tokens: 500,
    });
    for await (const event of stream) {
      content += event.choices?.[0]?.delta?.content ?? "";
    }
  } catch (error) {
    if (error instanceof RateLimitError) {
      return { success: false, error: "Rate limit exceeded. Please wait a moment and try again." };
    }
    if (error instanceof PaymentRequiredError) {
      return { success: false, error: "AI credits exhausted. Please add credits in Settings." };
    }
    if (error instanceof GatewayError) {
      console.error("AI gateway error:", error.code, error.httpStatus, error.ids);
      return { success: false, error: `AI gateway error: ${error.httpStatus ?? error.code}` };
    }
    throw error;
  }

  let extracted: ExtractedInvoice = { invoice_date: "", invoice_number: "", amount: "" };
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
      extracted = {
        invoice_date: String(parsed["invoice_date"] ?? ""),
        invoice_number: String(parsed["invoice_number"] ?? ""),
        amount: String(parsed["amount"] ?? ""),
      };
    }
  } catch {
    console.error("Failed to parse AI response:", content);
  }
  return { success: true, data: extracted };
}
