// Spec test cases (SPEC Section 4, A.3, A.25 B2) for the pure formulas.
import { describe, expect, it } from "vitest";
import * as F from "../src/formulas.ts";
import { roundDiv } from "../src/money.ts";
import { rng01, uuid5, NAMESPACE_URL } from "../src/rng.ts";

describe("money", () => {
  it("rounds half away from zero", () => {
    expect([roundDiv(5, 2), roundDiv(-5, 2), roundDiv(4, 3), roundDiv(-4, 3)]).toEqual([3, -3, 1, -1]);
  });
});
describe("rng", () => {
  it("is deterministic, in [0,1), and keys differ", () => {
    const a = rng01(["2.8.3", "acct", 7, "event-trigger"]);
    expect(a).toBe(rng01(["2.8.3", "acct", 7, "event-trigger"]));
    expect(a).toBeGreaterThanOrEqual(0); expect(a).toBeLessThan(1);
    expect(a).not.toBe(rng01(["2.8.3", "acct", 8, "event-trigger"]));
    expect(() => rng01(["a|b"])).toThrow();
  });
  it("uuid5 matches Python uuid.uuid5", () => {
    expect(uuid5(NAMESPACE_URL, "http://python.org/")).toBe("4c565f0d-3f5a-5890-b41b-20cf47701c5e");
  });
});
describe("wallet rules", () => {
  it("F3: W7 = -$100 gives $0.23, only on week-end turns", () => {
    expect(F.negativeInterest(-10000, 7)).toBe(23);
    expect(F.negativeInterest(-10000, 8)).toBe(0);
    expect(F.negativeInterest(0, 7)).toBe(0);
  });
  it("F2: ending at exactly $0 is not a crossing; one fee per week", () => {
    expect(F.crossesBelowZero(500, 0)).toBe(false);
    expect(F.crossesBelowZero(0, -1)).toBe(true);
    expect(F.overdraftFee(true, null, 10)).toBe(500);
    expect(F.overdraftFee(true, 2, 10)).toBe(0);
  });
  it("F4: exactly -$200 triggers Fresh Start; limit respected", () => {
    expect(F.freshStartCredit(-20000, 0, 3)).toBe(20000);
    expect(F.freshStartCredit(-19999, 0, 3)).toBe(0);
    expect(F.freshStartCredit(-30000, 3, 3)).toBe(0);
  });
});
describe("business rules", () => {
  it("F14/F15: 7% tax and 8% platform fee", () => {
    expect(F.salesTax(1200)).toBe(84);
    expect(F.platformFee(1200)).toBe(96);
  });
  it("F15: bulk discount and Supplier Discount multiply, rounded once", () => {
    expect(F.restockDebit(10, 60, false)).toBe(600);
    expect(F.restockDebit(30, 60, false)).toBe(1710);
    expect(F.restockDebit(100, 60, true)).toBe(4860);
  });
  it("F8: 5 questions need 4 correct", () => {
    expect(F.requiredCorrect(5)).toBe(4);
    expect(F.quizPassed(5, 3)).toBe(false);
  });
  it("A.25 B2 buy chances (millionths)", () => {
    const m = (a: "bargain" | "loyal" | "premium") => Math.round(F.buyChance(200, a, 1).pBuy * 1e6);
    expect([m("bargain"), m("loyal"), m("premium")]).toEqual([0, 336111, 750000]);
  });
});
describe("loans and savings (A.3)", () => {
  it("F23: personal $50 at 12% → $8.63; business $100 at 8% → $17.06", () => {
    expect(F.amortize(5000, 1200, 6).paymentCents).toBe(863);
    const b = F.amortize(10000, 800, 6);
    expect(b.paymentCents).toBe(1706);
    expect(b.rows[0]).toMatchObject({ interestCents: 67, principalCents: 1639 });
    expect(b.rows.reduce((s, r) => s + r.principalCents, 0)).toBe(10000);
  });
  it("F24: jar interest", () => {
    expect(F.jarInterest(10000, F.JAR_APR_BPS.locked)).toBe(25);
    expect(F.jarInterest(2000, F.JAR_APR_BPS.basic)).toBe(2);
  });
});
describe("shopper learning (F27 / M4)", () => {
  it("matches the fixture's gradient example", () => {
    // Fixture: p_source .75, eps 1.2, mult 1.10 → after_buy 1.1982694125329072, after_reject 1.2081584837734372
    const k: F.BuyChance = { pMax: 400, pSource: 0.75, pPrice: 0.75, mType: 1.1, mRel: 1.0, pRaw: 0.825, pBuy: 0.825 };
    expect(F.nextEpsilon(1.2, "bought", k)).toBeCloseTo(1.1982694125329072, 12);
    expect(F.nextEpsilon(1.2, "rejected", k)).toBeCloseTo(1.2081584837734372, 12);
    expect(F.nextEpsilon(1.2, "soldOut", k)).toBe(1.2);
  });
});
