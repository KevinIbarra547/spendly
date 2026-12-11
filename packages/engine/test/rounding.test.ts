import { describe, expect, it } from "vitest";
import { assertCents, roundRatioHalfAwayFromZero, roundToCents } from "../src/index.js";

describe("roundToCents (D2 round half away from zero)", () => {
  it.each([
    [0.5, 1],
    [-0.5, -1],
    [2.5, 3],
    [-2.5, -3],
    [1.5, 2],
    [2.4999, 2],
    [-2.4999, -2],
    [0, 0],
    [7, 7],
  ])("%s → %s", (input, expected) => {
    expect(roundToCents(input)).toBe(expected);
  });

  it("reads exact decimal strings (no binary float drift)", () => {
    // 1.005 dollars as cents = "100.5" → 101; a float-based Math.round(1.005 * 100) gives 100.
    expect(roundToCents("100.5")).toBe(101);
    expect(roundToCents("-100.5")).toBe(-101);
    expect(roundToCents("230.76923076923")).toBe(231);
    expect(roundToCents(".5")).toBe(1);
    expect(roundToCents("2.5e1")).toBe(25);
    expect(roundToCents(25n)).toBe(25);
  });

  it("rejects non-numbers", () => {
    expect(() => roundToCents(Number.NaN)).toThrow();
    expect(() => roundToCents(Infinity)).toThrow();
    expect(() => roundToCents("$1.00")).toThrow();
  });

  it("rounds exact ratios half away from zero", () => {
    expect(roundRatioHalfAwayFromZero(1n, 2n)).toBe(1n);
    expect(roundRatioHalfAwayFromZero(-1n, 2n)).toBe(-1n);
    expect(roundRatioHalfAwayFromZero(1n, -2n)).toBe(-1n);
    expect(roundRatioHalfAwayFromZero(5n, 3n)).toBe(2n);
    expect(() => roundRatioHalfAwayFromZero(1n, 0n)).toThrow();
  });
});

describe("assertCents", () => {
  it("accepts safe integers and rejects anything else", () => {
    expect(() => assertCents(-10000)).not.toThrow();
    expect(() => assertCents(1.5)).toThrow(TypeError);
    expect(() => assertCents(Number.MAX_SAFE_INTEGER + 1)).toThrow(TypeError);
    expect(() => assertCents("100" as unknown as number)).toThrow(TypeError);
  });
});
