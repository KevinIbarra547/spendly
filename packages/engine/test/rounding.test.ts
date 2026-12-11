import { describe, expect, it } from "vitest";
import { roundRatioToCents, roundToCents } from "../src/money/rounding.js";

describe("roundToCents (D2: half away from zero)", () => {
  it.each([
    ["0.5", 1],
    ["-0.5", -1],
    ["2.5", 3],
    ["-2.5", -3],
    ["1.4999", 1],
    ["-1.4999", -1],
    ["1.5", 2],
    ["0", 0],
    ["-0", 0],
    ["123", 123],
    ["0.49", 0],
  ])("%s -> %d", (input, expected) => {
    expect(roundToCents(input)).toBe(expected);
  });

  it("is exact where binary floats are not (tiny and long fractions)", () => {
    expect(roundToCents("1004.5")).toBe(1005);
    expect(roundToCents("0.000000000000000000005")).toBe(0);
    expect(roundToCents("2.50000000000000000001")).toBe(3);
  });

  it("rejects text that is not a decimal number", () => {
    expect(() => roundToCents("abc")).toThrow(TypeError);
    expect(() => roundToCents("1e3")).toThrow(TypeError);
    expect(() => roundToCents("")).toThrow(TypeError);
  });
});

describe("roundRatioToCents", () => {
  it("rounds exact fractions half away from zero", () => {
    expect(roundRatioToCents(1, 2)).toBe(1);
    expect(roundRatioToCents(-1, 2)).toBe(-1);
    expect(roundRatioToCents(5, 2)).toBe(3);
    expect(roundRatioToCents(1, -2)).toBe(-1);
    expect(roundRatioToCents(-7, -2)).toBe(4);
    expect(roundRatioToCents(1, 3)).toBe(0);
    expect(roundRatioToCents(2, 3)).toBe(1);
    expect(roundRatioToCents(120000n, 5200n)).toBe(23);
  });

  it("rejects non-integer inputs and a zero denominator", () => {
    expect(() => roundRatioToCents(1.5, 2)).toThrow(TypeError);
    expect(() => roundRatioToCents(1, 0)).toThrow(RangeError);
  });
});
