// Sandbox runner invariants: ledger adds up, turn-order rules hold, runs replay exactly.
import { describe, expect, it } from "vitest";
import { runSandbox } from "../src/sandbox.ts";
import { TEMPLATES } from "../src/catalog.ts";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("runSandbox", () => {
  it("every business: ledger sums to the wallet, at most one overdraft fee per week", () => {
    for (const t of TEMPLATES) {
      const r = runSandbox({ business: t.name, days: 90, jar: { type: "locked", depositCents: 2000 }, personalLoan: true });
      expect(sum(r.ledger.map((p) => p.amountCents))).toBe(r.final.walletCents);
      const feeWeeks = r.ledger.filter((p) => p.tag === "overdraft_fee").map((p) => Math.ceil(p.turn / 7));
      expect(new Set(feeWeeks).size).toBe(feeWeeks.length);
      expect(r.reports).toHaveLength(3);
    }
  });
  it("replays exactly with the same seed and changes with another", () => {
    const a = runSandbox({ business: "Sticker Shop", days: 30, seed: "x" });
    expect(runSandbox({ business: "Sticker Shop", days: 30, seed: "x" })).toEqual(a);
    expect(runSandbox({ business: "Sticker Shop", days: 30, seed: "y" }).days).not.toEqual(a.days);
  });
  it("physical business: loan proceeds at setup, rent and installment on turn 30", () => {
    const r = runSandbox({ business: "Lemonade Stand", days: 30 });
    expect(r.ledger.filter((p) => p.turn === 0).map((p) => p.tag)).toEqual(["starting_cash", "business_loan_proceeds", "supply_purchase"]);
    const t30 = r.ledger.filter((p) => p.turn === 30).map((p) => p.tag);
    expect(t30).toEqual(expect.arrayContaining(["rent_utilities", "loan_interest", "loan_principal"]));
    expect(r.final.loanOwedCents).toBe(10000 - 1639);
  });
  it("overspending leads to fee, weekly interest and Fresh Start in spec order", () => {
    // Big restocks at a price nobody pays drain the wallet.
    const r = runSandbox({ business: "Sneaker Resale", days: 60, priceCents: 15000, restockBelow: 100, restockPacks: 5 });
    const tags = r.ledger.map((p) => p.tag);
    expect(tags).toContain("overdraft_fee");
    expect(tags).toContain("fresh_start_credit");
    for (const turn of new Set(r.ledger.map((p) => p.turn))) {
      const order = r.ledger.filter((p) => p.turn === turn).map((p) => p.tag);
      const at = (k: string) => order.indexOf(k as never);
      if (at("overdraft_fee") >= 0 && at("negative_balance_interest") >= 0) expect(at("overdraft_fee")).toBeLessThan(at("negative_balance_interest"));
      if (at("fresh_start_credit") >= 0) expect(at("fresh_start_credit")).toBe(order.length - 1);
    }
    expect(r.ledger.filter((p) => p.tag === "negative_balance_interest").every((p) => p.turn % 7 === 0)).toBe(true);
  });
  it("jar deposit on turn 1 first earns at turn 60", () => {
    const r = runSandbox({ business: "Tutoring", days: 90, jar: { type: "basic", depositCents: 12000 } });
    expect(r.days[29].jarCents).toBe(12000);
    expect(r.days[59].jarCents).toBe(12010);
    expect(r.days[89].jarCents).toBe(12020);
  });
});
