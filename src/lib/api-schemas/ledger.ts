import { z } from "zod/v4";

const Timestamp = z.iso.datetime({ offset: true });
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const Language = z.enum(["english", "arabic"]);
export const InvoiceStatus = z.enum(["pending", "sent", "paid", "objected"]);

export const Customer = z.object({
  id: z.uuid(),
  name: z.string(),
  nameAr: z.string().nullable(),
  phone: z.string(),
  due: z.number(),
  credit: z.number(),
  unpaidCount: z.number().int(),
  oldestUnpaidDate: Day.nullable(),
});

export const Invoice = z.object({
  id: z.uuid(),
  customerId: z.uuid(),
  customerName: z.string(),
  invoiceNumber: z.string(),
  invoiceDate: Day,
  amount: z.number(),
  status: InvoiceStatus,
  imageUrl: z.string().nullable(),
  sentAt: Timestamp.nullable(),
  createdAt: Timestamp,
});

export const Payment = z.object({
  id: z.uuid(),
  customerId: z.uuid(),
  customerName: z.string(),
  amount: z.number(),
  paymentDate: Day,
  notes: z.string().nullable(),
  sentAt: Timestamp.nullable(),
  createdAt: Timestamp,
});

export const DayInput = Day;
