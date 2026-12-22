import { describe, expect, it } from "vitest";

import { allocateFifo, balanceOf } from "@/lib/ledger";

describe("customer account", () => {
  it("due is total invoices minus total payments", () => {
    expect(balanceOf(500, 180)).toEqual({ due: 320, credit: 0 });
  });

  it("an overpayment becomes credit, not a negative due", () => {
    expect(balanceOf(100, 150)).toEqual({ due: 0, credit: 50 });
  });

  it("payments settle the oldest invoices first, and only in full", () => {
    const invoices = [
      { id: "old", amount: 100 },
      { id: "mid", amount: 200 },
      { id: "new", amount: 50 },
    ];
    expect(allocateFifo(invoices, 160)).toEqual({ paid: ["old", "new"], unpaid: ["mid"] });
  });
});
