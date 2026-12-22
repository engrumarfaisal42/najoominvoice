// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface CreateCustomerInput {
  name: string;
  nameAr?: string;
  phone: string;
}
export interface CreateCustomerOutput {
  id: string;
  name: string;
  nameAr: string | null;
  phone: string;
  due: number;
  credit: number;
  unpaidCount: number;
  oldestUnpaidDate: string | null;
}
export function createCustomer(input: CreateCustomerInput): Promise<CreateCustomerOutput> {
  return api.post<CreateCustomerOutput>(`/api/public/customers`, input);
}

export interface CreateInvoiceInput {
  customerId: string;
  invoiceNumber: string;
  invoiceDate: string;
  amount: number;
  imageBase64?: string;
}
export interface CreateInvoiceOutput {
  invoice: {
    id: string;
    customerId: string;
    customerName: string;
    invoiceNumber: string;
    invoiceDate: string;
    amount: number;
    status: "pending" | "sent" | "paid" | "objected" | "__unknown__";
    imageUrl: string | null;
    sentAt: string | null;
    createdAt: string;
  };
  totalDue: number;
  credit: number;
}
export function createInvoice(input: CreateInvoiceInput): Promise<CreateInvoiceOutput> {
  return api.post<CreateInvoiceOutput>(`/api/public/invoices`, input).then((data) => _knownEnums(data, {"props":{"invoice":{"props":{"status":{"enum":["pending","sent","paid","objected"]}}}}}) as CreateInvoiceOutput);
}

export interface CreatePaymentInput {
  customerId: string;
  amount: number;
  paymentDate: string;
  notes?: string;
}
export interface CreatePaymentOutput {
  payment: {
    id: string;
    customerId: string;
    customerName: string;
    amount: number;
    paymentDate: string;
    notes: string | null;
    sentAt: string | null;
    createdAt: string;
  };
  remainingDue: number;
  credit: number;
  invoicesPaid: number;
}
export function createPayment(input: CreatePaymentInput): Promise<CreatePaymentOutput> {
  return api.post<CreatePaymentOutput>(`/api/public/payments`, input);
}

export interface GetCustomerInput {
  id: string;
}
export interface GetCustomerOutput {
  customer: {
    id: string;
    name: string;
    nameAr: string | null;
    phone: string;
    due: number;
    credit: number;
    unpaidCount: number;
    oldestUnpaidDate: string | null;
  };
  invoices: {
    id: string;
    customerId: string;
    customerName: string;
    invoiceNumber: string;
    invoiceDate: string;
    amount: number;
    status: "pending" | "sent" | "paid" | "objected" | "__unknown__";
    imageUrl: string | null;
    sentAt: string | null;
    createdAt: string;
  }[];
  payments: {
    id: string;
    customerId: string;
    customerName: string;
    amount: number;
    paymentDate: string;
    notes: string | null;
    sentAt: string | null;
    createdAt: string;
  }[];
}
export function getCustomer(input: GetCustomerInput): Promise<GetCustomerOutput> {
  const { id, ...rest } = input;
  return api.get<GetCustomerOutput>(`/api/public/customers/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"invoices":{"items":{"props":{"status":{"enum":["pending","sent","paid","objected"]}}}}}}) as GetCustomerOutput);
}

export interface ListCustomersOutput {
  customers: {
    id: string;
    name: string;
    nameAr: string | null;
    phone: string;
    due: number;
    credit: number;
    unpaidCount: number;
    oldestUnpaidDate: string | null;
  }[];
  totalOutstanding: number;
}
export function listCustomers(): Promise<ListCustomersOutput> {
  return api.get<ListCustomersOutput>(`/api/public/customers`);
}

export interface ListInvoicesOutput {
  invoices: {
    id: string;
    customerId: string;
    customerName: string;
    invoiceNumber: string;
    invoiceDate: string;
    amount: number;
    status: "pending" | "sent" | "paid" | "objected" | "__unknown__";
    imageUrl: string | null;
    sentAt: string | null;
    createdAt: string;
  }[];
}
export function listInvoices(): Promise<ListInvoicesOutput> {
  return api.get<ListInvoicesOutput>(`/api/public/invoices`).then((data) => _knownEnums(data, {"props":{"invoices":{"items":{"props":{"status":{"enum":["pending","sent","paid","objected"]}}}}}}) as ListInvoicesOutput);
}

export interface ListPaymentsOutput {
  payments: {
    id: string;
    customerId: string;
    customerName: string;
    amount: number;
    paymentDate: string;
    notes: string | null;
    sentAt: string | null;
    createdAt: string;
  }[];
}
export function listPayments(): Promise<ListPaymentsOutput> {
  return api.get<ListPaymentsOutput>(`/api/public/payments`);
}

export interface MarkInvoiceSentInput {
  id: string;
  language: "english" | "arabic";
}
export interface MarkInvoiceSentOutput {
  ok: boolean;
}
export function markInvoiceSent(input: MarkInvoiceSentInput): Promise<MarkInvoiceSentOutput> {
  const { id, ...rest } = input;
  return api.post<MarkInvoiceSentOutput>(`/api/public/invoices/${encodeURIComponent(String(id))}/sent`, rest);
}

export interface MarkPaymentSentInput {
  id: string;
  language: "english" | "arabic";
}
export interface MarkPaymentSentOutput {
  ok: boolean;
}
export function markPaymentSent(input: MarkPaymentSentInput): Promise<MarkPaymentSentOutput> {
  const { id, ...rest } = input;
  return api.post<MarkPaymentSentOutput>(`/api/public/payments/${encodeURIComponent(String(id))}/sent`, rest);
}

export interface ScanInvoicePhotoInput {
  imageBase64: string;
}
export interface ScanInvoicePhotoOutput {
  invoiceNumber: string;
  invoiceDate: string;
  amount: string;
}
export function scanInvoicePhoto(input: ScanInvoicePhotoInput): Promise<ScanInvoicePhotoOutput> {
  return api.post<ScanInvoicePhotoOutput>(`/api/public/invoice-scan`, input);
}

export interface SignInInput {
  username: string;
  password: string;
}
export interface SignInOutput {
  sessionToken: string;
  expiresAt: string;
}
export function signIn(input: SignInInput): Promise<SignInOutput> {
  return api.post<SignInOutput>(`/api/public/session`, input);
}

export interface SignOutOutput {
  ok: boolean;
}
export function signOut(): Promise<SignOutOutput> {
  return api.delete<SignOutOutput>(`/api/public/session`);
}
