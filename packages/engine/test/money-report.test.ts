import { describe, expect, it } from "vitest";
import { applyLedgerEntries, moneyReportAggregates, type LedgerEntryInput } from "../src/index.js";

const entries: LedgerEntryInput[] = [
  { tag: "business_receipts", amountCents: 12600 },
  { tag: "sales_tax", amountCents: -882 },
  { tag: "platform_fee", amountCents: -1008 },
  { tag: "inventory_purchase", amountCents: -600 },
  { tag: "inventory_purchase", amountCents: -600 },
  { tag: "loan_interest", amountCents: -67 },
  { tag: "loan_principal", amountCents: -1639 },
  { tag: "overdraft_fee", amountCents: -500 },
  { tag: "savings_deposit", amountCents: -2000 },
];

describe("F20 Money Report aggregates", () => {
  const r = moneyReportAggregates(entries);

  it("net change reconciles to the wallet ledger (F1)", () => {
    expect(r.walletNetChangeCents).toBe(applyLedgerEntries(0, entries).endCents);
    expect(r.gainedCents - r.spentCents).toBe(r.walletNetChangeCents);
  });

  it("cost of debt = loan interest + debt interest + overdraft fees", () => {
    expect(r.costOfDebtCents).toBe(567);
  });

  it("biggest drain excludes loan principal and savings transfers", () => {
    expect(r.biggestDrain).toBe("inventory_purchase");
    expect(r.drainByCategory.inventory_purchase).toBe(1200);
  });

  it("ties follow the spec order (supplies before rent before platform fee ...)", () => {
    const tie = moneyReportAggregates([
      { tag: "sales_tax", amountCents: -100 },
      { tag: "platform_fee", amountCents: -100 },
    ]);
    expect(tie.biggestDrain).toBe("platform_fee");
  });

  it("no expense → no biggest drain; no businesses → no top earner", () => {
    const empty = moneyReportAggregates([{ tag: "starting_cash", amountCents: 10000 }]);
    expect(empty.biggestDrain).toBeNull();
    expect(empty.topEarnerBusinessId).toBeNull();
    expect(moneyReportAggregates([]).walletNetChangeCents).toBe(0);
  });

  it("top earner by contribution; ties → lowest catalog id, then earliest creation", () => {
    const pick = (b: Parameters<typeof moneyReportAggregates>[1]) => moneyReportAggregates([], b).topEarnerBusinessId;
    expect(pick([
      { businessId: "a", catalogId: 5, createdAt: "2026-01-01T00:00:00Z", contributionCents: -100 },
      { businessId: "b", catalogId: 1, createdAt: "2026-01-02T00:00:00Z", contributionCents: -50 },
    ])).toBe("b");
    expect(pick([
      { businessId: "a", catalogId: 5, createdAt: "2026-01-01T00:00:00Z", contributionCents: 300 },
      { businessId: "b", catalogId: 1, createdAt: "2026-01-02T00:00:00Z", contributionCents: 300 },
    ])).toBe("b");
    expect(pick([
      { businessId: "a", catalogId: 1, createdAt: "2026-01-03T00:00:00Z", contributionCents: 300 },
      { businessId: "b", catalogId: 1, createdAt: "2026-01-02T00:00:00Z", contributionCents: 300 },
    ])).toBe("b");
  });
});
