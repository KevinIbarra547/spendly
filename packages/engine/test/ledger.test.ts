import { describe, expect, it } from "vitest";
import { applyLedgerEntries, type LedgerPosting } from "../src/wallet/ledger.js";
import { LEDGER_TAGS } from "../src/wallet/ledgerTag.js";

describe("F1 applyLedgerEntries", () => {
  it("returns start + credits - debits with a running balance per entry", () => {
    const result = applyLedgerEntries(10000, [
      { tag: "business_receipts", amountCents: 1500 },
      { tag: "inventory_purchase", amountCents: -250 },
      { tag: "sales_tax", amountCents: -105 },
    ]);
    expect(result.endCents).toBe(10000 + 1500 - 250 - 105);
    expect(result.entries.map((e) => e.balanceAfterCents)).toEqual([11500, 11250, 11145]);
  });

  it("allows the balance to cross below zero (F1 never blocks it)", () => {
    const result = applyLedgerEntries(100, [
      { tag: "rent_utilities", amountCents: -300 },
      { tag: "business_receipts", amountCents: 50 },
    ]);
    expect(result.entries.map((e) => e.balanceAfterCents)).toEqual([-200, -150]);
    expect(result.endCents).toBe(-150);
  });

  it("returns the start balance unchanged for no entries", () => {
    expect(applyLedgerEntries(-42, [])).toEqual({ startCents: -42, endCents: -42, entries: [] });
  });

  it("accepts every A.22 LedgerTag", () => {
    const entries = LEDGER_TAGS.map((tag) => ({ tag, amountCents: 1 }));
    expect(applyLedgerEntries(0, entries).endCents).toBe(LEDGER_TAGS.length);
  });

  it("rejects an unknown tag, including the invalid `business` tag", () => {
    for (const tag of ["business", "business_receipt", "", "BUSINESS_RECEIPTS"]) {
      expect(() => applyLedgerEntries(0, [{ tag, amountCents: 1 } as unknown as LedgerPosting])).toThrow(TypeError);
    }
  });

  it("rejects non-integer cents", () => {
    expect(() => applyLedgerEntries(1.5, [])).toThrow(TypeError);
    expect(() => applyLedgerEntries(0, [{ tag: "business_receipts", amountCents: 0.1 }])).toThrow(TypeError);
    expect(() => applyLedgerEntries(0, [{ tag: "business_receipts", amountCents: Number.NaN }])).toThrow(TypeError);
  });

  it("does not mutate its input", () => {
    const entries: LedgerPosting[] = [{ tag: "starting_cash", amountCents: 10000 }];
    applyLedgerEntries(0, entries);
    expect(entries).toEqual([{ tag: "starting_cash", amountCents: 10000 }]);
  });
});
