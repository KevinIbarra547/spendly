import { describe, expect, it } from "vitest";
import {
  BUSINESS_LOAN,
  PERSONAL_LOAN,
  amortizationSchedule,
  earlyPayoffCents,
  firstDueTurn,
  isValidJarDeposit,
  jarMonthlyInterestCents,
  lockedMaturityTurn,
  monthlyInterestCents,
  scheduledPaymentCents,
  withdrawalAllowed,
} from "../src/index.js";

describe("F23 loans", () => {
  it("baseline payments: personal $8.63, business $17.06", () => {
    expect(scheduledPaymentCents(PERSONAL_LOAN)).toBe(863);
    expect(scheduledPaymentCents(BUSINESS_LOAN)).toBe(1706);
  });

  it("business loan month 1 is $0.67 interest and $16.39 principal", () => {
    const [first] = amortizationSchedule(BUSINESS_LOAN);
    expect(first).toEqual({
      month: 1, openingPrincipalCents: 10000, interestCents: 67, principalCents: 1639, paymentCents: 1706,
      closingPrincipalCents: 8361,
    });
  });

  it("schedules end at exactly zero (final payment adjusted)", () => {
    // Expected rows from an independent Python Fraction calculation.
    const personal = amortizationSchedule(PERSONAL_LOAN);
    expect(personal.map((r) => [r.interestCents, r.paymentCents])).toEqual([
      [50, 863], [42, 863], [34, 863], [25, 863], [17, 863], [9, 862],
    ]);
    expect(personal.at(-1)?.closingPrincipalCents).toBe(0);
    const business = amortizationSchedule(BUSINESS_LOAN);
    expect(business.map((r) => r.interestCents)).toEqual([67, 56, 45, 34, 23, 11]);
    expect(business.at(-1)).toMatchObject({ paymentCents: 1706, closingPrincipalCents: 0 });
    for (const rows of [personal, business]) {
      expect(rows.reduce((s, r) => s + r.principalCents, 0)).toBe(rows[0].openingPrincipalCents);
    }
  });

  it("monthly interest is opening principal × APR / 12, rounded", () => {
    expect(monthlyInterestCents(10000, 800)).toBe(67);
    expect(monthlyInterestCents(5000, 1200)).toBe(50);
  });

  it("first due turn is the first month-end at or after creation", () => {
    expect([1, 29, 30, 31].map(firstDueTurn)).toEqual([30, 30, 30, 60]);
  });

  it("early payoff adds principal × APR × turns / 360", () => {
    expect(earlyPayoffCents(3000, 800, 15)).toBe(3010);
    expect(earlyPayoffCents(3000, 800, 0)).toBe(3000);
  });
});

describe("F24 savings jars", () => {
  it("a $100 Basic jar earns $0.08 at month-end", () => {
    expect(jarMonthlyInterestCents(10000, "basic")).toBe(8);
  });

  it("Locked earns 3%: $100 → $0.25", () => {
    expect(jarMonthlyInterestCents(10000, "locked")).toBe(25);
    expect(jarMonthlyInterestCents(0, "locked")).toBe(0);
  });

  it("locked deposits mature 90 turns later", () => {
    expect(lockedMaturityTurn(5)).toBe(95);
  });

  it("minimum deposit is $1.00", () => {
    expect(isValidJarDeposit(99)).toBe(false);
    expect(isValidJarDeposit(100)).toBe(true);
  });

  it("Basic withdraws any balance; Locked only matured lots", () => {
    expect(withdrawalAllowed("basic", 500, { balanceCents: 500, currentTurn: 2 })).toBe(true);
    expect(withdrawalAllowed("basic", 501, { balanceCents: 500, currentTurn: 2 })).toBe(false);
    const lots = [{ depositTurn: 1, valueCents: 1000 }, { depositTurn: 50, valueCents: 2000 }];
    expect(withdrawalAllowed("locked", 1000, { balanceCents: 3000, lots, currentTurn: 91 })).toBe(true);
    expect(withdrawalAllowed("locked", 1001, { balanceCents: 3000, lots, currentTurn: 91 })).toBe(false);
    expect(withdrawalAllowed("locked", 1000, { balanceCents: 3000, lots, currentTurn: 90 })).toBe(false);
    expect(withdrawalAllowed("locked", 3000, { balanceCents: 3000, lots, currentTurn: 140 })).toBe(true);
  });
});
