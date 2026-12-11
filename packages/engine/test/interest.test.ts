import { describe, expect, it } from "vitest";
import { weeklyDebtInterestCents } from "../src/wallet/interest.js";

describe("F3 weeklyDebtInterestCents", () => {
  it("charges 23 cents for -$100 at turn 7 (SPEC.md F3 test vector)", () => {
    expect(weeklyDebtInterestCents(-10000, 7)).toBe(23);
  });

  it("charges on every turn divisible by 7", () => {
    expect(weeklyDebtInterestCents(-10000, 14)).toBe(23);
    expect(weeklyDebtInterestCents(-10000, 70)).toBe(23);
  });

  it("charges nothing on other turns", () => {
    for (const turn of [1, 6, 8, 13, 15]) expect(weeklyDebtInterestCents(-10000, turn)).toBe(0);
  });

  it("charges nothing when the balance is zero or positive", () => {
    expect(weeklyDebtInterestCents(0, 7)).toBe(0);
    expect(weeklyDebtInterestCents(5000, 7)).toBe(0);
  });

  it("rounds half away from zero on the exact 12/5200 fraction", () => {
    // 2600 * 12 / 5200 = 6 exactly; 217 * 12 / 5200 = 0.5007... -> 1; 216 * 12 / 5200 = 0.498... -> 0
    expect(weeklyDebtInterestCents(-2600, 7)).toBe(6);
    expect(weeklyDebtInterestCents(-217, 7)).toBe(1);
    expect(weeklyDebtInterestCents(-216, 7)).toBe(0);
  });

  it("rejects non-integer cents and invalid turns", () => {
    expect(() => weeklyDebtInterestCents(-100.5, 7)).toThrow(TypeError);
    expect(() => weeklyDebtInterestCents(-100, 0)).toThrow(RangeError);
    expect(() => weeklyDebtInterestCents(-100, 7.5)).toThrow(RangeError);
  });
});
