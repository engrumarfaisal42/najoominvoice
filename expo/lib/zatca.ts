// Reads the QR code printed on Saudi tax invoices (ZATCA phase 1 and phase 2).
export interface ZatcaQrData {
  seller?: string;
  vatNumber?: string;
  timestamp?: string;
  total: string;
  vat?: string;
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function base64ToBytes(input: string): number[] | null {
  const s = input.replace(/=+$/, "");
  if (!s || /[^A-Za-z0-9+/]/.test(s)) return null;
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of s) {
    buffer = (buffer << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 0xff);
    }
  }
  return out;
}

function utf8(bytes: number[]): string {
  let out = "";
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i] ?? 0;
    let code = b;
    let extra = 0;
    if (b >= 0xf0) [code, extra] = [b & 0x07, 3];
    else if (b >= 0xe0) [code, extra] = [b & 0x0f, 2];
    else if (b >= 0xc0) [code, extra] = [b & 0x1f, 1];
    for (let k = 1; k <= extra; k++) code = (code << 6) | ((bytes[i + k] ?? 0) & 0x3f);
    out += String.fromCodePoint(code);
    i += extra + 1;
  }
  return out;
}

function toBytes(raw: string): number[] | null {
  let s = raw.trim().replace(/\s+/g, "");
  try {
    if (/%[0-9A-F]{2}/i.test(s)) s = decodeURIComponent(s);
  } catch {
    // keep the text as scanned
  }
  const m = /[?&](?:d|data|qr)=([^&]+)/i.exec(s);
  if (m?.[1]) s = m[1];
  return base64ToBytes(s.replace(/-/g, "+").replace(/_/g, "/"));
}

/** Null when the code holds no total. */
export function parseZatcaQr(raw: string): ZatcaQrData | null {
  const bytes = toBytes(raw);
  const out: Partial<ZatcaQrData> = {};
  if (bytes) {
    let i = 0;
    while (i + 2 <= bytes.length) {
      const tag = bytes[i] ?? 0;
      let len = bytes[i + 1] ?? 0;
      let start = i + 2;
      // Long-form length: phase 2 signature fields exceed 127 bytes.
      if (len & 0x80) {
        const n = len & 0x7f;
        if (n > 0 && n <= 3 && start + n <= bytes.length) {
          len = 0;
          for (let k = 0; k < n; k++) len = (len << 8) | (bytes[start + k] ?? 0);
          start += n;
        }
      }
      if (start + len > bytes.length) {
        if (tag === 4 && !out.total) out.total = utf8(bytes.slice(start)).trim();
        break;
      }
      if (tag >= 1 && tag <= 5) {
        const value = utf8(bytes.slice(start, start + len)).trim();
        if (tag === 1) out.seller = value;
        else if (tag === 2) out.vatNumber = value;
        else if (tag === 3) out.timestamp = value;
        else if (tag === 4) out.total = value;
        else out.vat = value;
      }
      if (tag > 5 && out.total && out.timestamp) break;
      i = start + len;
    }
  }
  if (!out.total) {
    const t = /(?:total|الإجمالي|المبلغ)[^\d]*([\d,]+\.?\d*)/i.exec(raw);
    if (t?.[1]) out.total = t[1];
    const d = /\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?/.exec(raw);
    if (d) out.timestamp = d[0];
  }
  const total = (out.total ?? "").replace(/,/g, "").replace(/[^\d.]/g, "");
  if (!total || Number.isNaN(Number.parseFloat(total))) return null;
  return { ...out, total };
}

/** The invoice's day and time in Saudi Arabia (UTC+3), from the code's timestamp. */
export function zatcaWhen(ts: string | undefined): { day: string; time: string } {
  if (!ts) return { day: "", time: "" };
  if (/Z$|[+-]\d{2}:?\d{2}$/.test(ts)) {
    const at = new Date(ts).getTime();
    if (!Number.isNaN(at)) {
      const riyadh = new Date(at + 3 * 3600 * 1000).toISOString();
      return { day: riyadh.slice(0, 10), time: riyadh.slice(11, 16) };
    }
  }
  const d = /(\d{4}-\d{2}-\d{2})/.exec(ts);
  const t = /[T ](\d{2}):(\d{2})/.exec(ts);
  return { day: d?.[1] ?? "", time: t ? `${t[1]}:${t[2]}` : "" };
}
