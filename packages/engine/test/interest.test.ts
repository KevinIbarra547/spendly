import { describe, expect, it } from "vitest";
import { weeklyDebtInterestCents } from "../src/index.js";

describe("weeklyDebtInterestCents (F3)", () => {
  it("spec test vector: −$100.00 at turn 7 → 23 cents", () => {
    expect(weeklyDebtInterestCents(-10000, 7)).toBe(23);
  });

  it("charges on every multiple of 7", () => {
    expect(weeklyDebtInterestCents(-10000, 14)).toBe(23);
    expect(weeklyDebtInterestCents(-10000, 21)).toBe(23);
  });

  it("returns 0 on turns that are not a multiple of 7", () => {
    expect(weeklyDebtInterestCents(-10000, 6)).toBe(0);
    expect(weeklyDebtInterestCents(-10000, 8)).toBe(0);
  });

  it("returns 0 for a zero or positive balance", () => {
    expect(weeklyDebtInterestCents(0, 7)).toBe(0);
    expect(weeklyDebtInterestCents(10000, 7)).toBe(0);
  });

  it("rounds half away from zero on the exact 12/5200 rate", () => {
    // |W| × 12 / 5200: 650 cents → 1.5 exactly → 2; 649 → 1.4977 → 1.
    expect(weeklyDebtInterestCents(-650, 7)).toBe(2);
    expect(weeklyDebtInterestCents(-649, 7)).toBe(1);
    expect(weeklyDebtInterestCents(-1, 7)).toBe(0);
  });

  it("rejects bad input", () => {
    expect(() => weeklyDebtInterestCents(-100.5, 7)).toThrow(TypeError);
    expect(() => weeklyDebtInterestCents(-100, 0)).toThrow(RangeError);
    expect(() => weeklyDebtInterestCents(-100, 7.5)).toThrow(RangeError);
  });
});
