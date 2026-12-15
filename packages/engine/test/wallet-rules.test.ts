import { describe, expect, it } from "vitest";
import { crossesBelowZero, freshStart, overdraftFeeCents, weekOfTurn } from "../src/index.js";

describe("F2 overdraft fee", () => {
  it("weeks are turns 1–7, 8–14, ...", () => {
    expect([1, 7, 8, 14, 15].map(weekOfTurn)).toEqual([1, 1, 2, 2, 3]);
  });

  it("a crossing is >= 0 → < 0 only; ending at exactly $0 is not a crossing", () => {
    expect(crossesBelowZero(100, -1)).toBe(true);
    expect(crossesBelowZero(0, -1)).toBe(true);
    expect(crossesBelowZero(100, 0)).toBe(false);
    expect(crossesBelowZero(-5, -10)).toBe(false);
  });

  it("charges $5 at most once per week", () => {
    expect(overdraftFeeCents(true, null, 3)).toBe(500);
    expect(overdraftFeeCents(true, 1, 5)).toBe(0); // already charged in week 1
    expect(overdraftFeeCents(true, 1, 8)).toBe(500); // week 2
    expect(overdraftFeeCents(false, null, 3)).toBe(0);
  });

  it("over a simulated week with three crossings, only one fee is charged", () => {
    let lastFeeWeek: number | null = null;
    let fees = 0;
    for (const turn of [2, 4, 6]) {
      const fee = overdraftFeeCents(true, lastFeeWeek, turn);
      if (fee > 0) lastFeeWeek = weekOfTurn(turn);
      fees += fee;
    }
    expect(fees).toBe(500);
  });
});

describe("F4 Fresh Start", () => {
  it("exactly −$200 triggers and credits back to $0", () => {
    expect(freshStart(-20000, 0, "free")).toEqual({ creditCents: 20000, usesConsumedAfter: 1, noUsesRemaining: false });
  });

  it("matches the spec example: −$203.00 with a use left", () => {
    expect(freshStart(-20300, 2, "free").creditCents).toBe(20300);
  });

  it("−$199.99 does not trigger", () => {
    expect(freshStart(-19999, 0, "free")).toEqual({ creditCents: 0, usesConsumedAfter: 0, noUsesRemaining: false });
  });

  it("Free allows 3 uses, Premium 5", () => {
    expect(freshStart(-30000, 3, "free")).toEqual({ creditCents: 0, usesConsumedAfter: 3, noUsesRemaining: true });
    expect(freshStart(-30000, 3, "premium").creditCents).toBe(30000);
    expect(freshStart(-30000, 5, "premium").noUsesRemaining).toBe(true);
  });
});
