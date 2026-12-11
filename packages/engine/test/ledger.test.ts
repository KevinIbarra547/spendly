// F1 tests. Amounts are placeholder test values (SPEC.md F1 marks its own example as ILLUSTRATIVE ONLY).
import { describe, expect, it } from "vitest";
import { LEDGER_TAGS, applyLedgerEntries, type LedgerTag } from "../src/index.js";

describe("applyLedgerEntries (F1)", () => {
  it("returns start + credits − debits with a running balance per entry", () => {
    const r = applyLedgerEntries(10000, [
      { tag: "inventory_purchase", amountCents: -250 },
      { tag: "business_receipts", amountCents: 400 },
      { tag: "sales_tax", amountCents: -28 },
    ]);
    expect(r.creditsCents).toBe(400);
    expect(r.debitsCents).toBe(278);
    expect(r.endCents).toBe(10000 + 400 - 278);
    expect(r.entries.map((e) => e.balanceAfterCents)).toEqual([9750, 10150, 10122]);
  });

  it("matches the spec's illustrative case: 10,000 − 250 = 9,750", () => {
    expect(applyLedgerEntries(10000, [{ tag: "rent_utilities", amountCents: -250 }]).endCents).toBe(9750);
  });

  it("lets the balance cross below zero (not blocked)", () => {
    const r = applyLedgerEntries(100, [{ tag: "inventory_purchase", amountCents: -300 }]);
    expect(r.endCents).toBe(-200);
    expect(r.entries[0]?.balanceAfterCents).toBe(-200);
  });

  it("returns the start balance for no entries", () => {
    expect(applyLedgerEntries(-50, [])).toEqual({ startCents: -50, creditsCents: 0, debitsCents: 0, endCents: -50, entries: [] });
  });

  it("rejects an unknown tag, including the invalid 'business' tag", () => {
    expect(() => applyLedgerEntries(0, [{ tag: "business" as LedgerTag, amountCents: 100 }])).toThrow(/LedgerTag/);
    expect(() => applyLedgerEntries(0, [{ tag: "business_receipt" as LedgerTag, amountCents: 100 }])).toThrow(/LedgerTag/);
  });

  it("accepts every A.22 LedgerTag", () => {
    expect(LEDGER_TAGS).toHaveLength(18);
    expect(() => applyLedgerEntries(0, LEDGER_TAGS.map((tag) => ({ tag, amountCents: 1 })))).not.toThrow();
  });

  it("rejects non-integer cents", () => {
    expect(() => applyLedgerEntries(10.5, [])).toThrow(TypeError);
    expect(() => applyLedgerEntries(0, [{ tag: "starting_cash", amountCents: 0.1 }])).toThrow(TypeError);
  });

  it("does not mutate its input", () => {
    const entries = [{ tag: "starting_cash" as const, amountCents: 100 }];
    applyLedgerEntries(0, entries);
    expect(entries).toEqual([{ tag: "starting_cash", amountCents: 100 }]);
  });
});
