import { expect, test } from "bun:test";

import { parseZatcaQr, zatcaWhen } from "./zatca";

function tlv(tag: number, value: string | Uint8Array): number[] {
  const bytes = typeof value === "string" ? [...new TextEncoder().encode(value)] : [...value];
  const len = bytes.length < 128 ? [bytes.length] : [0x82, bytes.length >> 8, bytes.length & 0xff];
  return [tag, ...len, ...bytes];
}
const b64 = (bytes: number[]) => Buffer.from(bytes).toString("base64");

test("phase 1 code gives the total and the Saudi date and time", () => {
  const code = b64([
    ...tlv(1, "سوق نجوم"),
    ...tlv(2, "310122393500003"),
    ...tlv(3, "2026-12-22T10:30:00Z"),
    ...tlv(4, "115.00"),
    ...tlv(5, "15.00"),
  ]);
  const qr = parseZatcaQr(code);
  expect(qr?.total).toBe("115.00");
  expect(qr?.seller).toBe("سوق نجوم");
  expect(zatcaWhen(qr?.timestamp)).toEqual({ day: "2026-12-22", time: "13:30" });
});

test("phase 2 code with a long signature field still gives the total", () => {
  const code = b64([
    ...tlv(1, "Najoom Market"),
    ...tlv(2, "310122393500003"),
    ...tlv(3, "2026-12-22T23:30:00"),
    ...tlv(4, "1,250.50"),
    ...tlv(5, "163.11"),
    ...tlv(6, "hash"),
    ...tlv(7, new Uint8Array(200).fill(7)),
  ]);
  const qr = parseZatcaQr(code);
  expect(qr?.total).toBe("1250.50");
  expect(zatcaWhen(qr?.timestamp)).toEqual({ day: "2026-12-22", time: "23:30" });
});

test("a code without a total is refused", () => {
  expect(parseZatcaQr("https://example.com")).toBeNull();
});
