import { describe, expect, it } from "vitest";
import {
  ShopperConfigurationError,
  assertValidOrder,
  bulkDiscountPercent,
  businessContributionCents,
  consumeFifo,
  grossRevenueCents,
  inflateUnitCostCents,
  physicalMonthlyBillCents,
  platformFeeCents,
  restockCost,
  salesTaxCents,
  sourceBuyChanceMillionths,
} from "../src/index.js";

describe("F13 gross revenue and F6/F14 sales tax", () => {
  it("gross = price × units summed over types", () => {
    expect(grossRevenueCents(200, [1, 2, 0])).toBe(600);
    expect(grossRevenueCents(200, [])).toBe(0);
  });

  it("tax is 7% rounded half away from zero, once", () => {
    expect(salesTaxCents(600)).toBe(42);
    expect(salesTaxCents(12600)).toBe(882); // golden fixture Sticker Shop: $126.00 → $8.82
    expect(salesTaxCents(50)).toBe(4); // 3.5 → 4
    expect(salesTaxCents(0)).toBe(0);
  });
});

describe("F7 source buy chance (A.25 B2 lab vectors)", () => {
  // Sticker Shop scale 1.0, price $2.00; maxima $1.00 / $2.40 / $4.00.
  it("Bargain 0, Loyal 336111, Premium 750000 millionths", () => {
    expect(sourceBuyChanceMillionths(200, 100, "bargain_hunter")).toBe(0);
    expect(sourceBuyChanceMillionths(200, 240, "loyal_regular")).toBe(336111);
    expect(sourceBuyChanceMillionths(200, 400, "premium_buyer")).toBe(750000);
  });

  it("weighted 40/40/20 expected chance is 284444 millionths", () => {
    const weighted =
      (40 * sourceBuyChanceMillionths(200, 100, "bargain_hunter") +
        40 * sourceBuyChanceMillionths(200, 240, "loyal_regular") +
        20 * sourceBuyChanceMillionths(200, 400, "premium_buyer")) / 100;
    expect(Math.round(weighted)).toBe(284444);
  });

  it("p=0 is 1 before modifiers and Loyal is capped at 1", () => {
    expect(sourceBuyChanceMillionths(0, 100, "bargain_hunter")).toBe(1_000_000);
    expect(sourceBuyChanceMillionths(10, 240, "loyal_regular")).toBe(1_000_000);
  });

  it("p_max <= 0 is a configuration error", () => {
    expect(() => sourceBuyChanceMillionths(100, 0, "premium_buyer")).toThrow(ShopperConfigurationError);
  });
});

describe("F15 supply costs", () => {
  it("bulk discount tiers: 0 / 5% at 25 / 10% at 100", () => {
    expect([10, 24, 25, 99, 100, 1000].map(bulkDiscountPercent)).toEqual([0, 0, 5, 5, 10, 10]);
  });

  it("restock debit multiplies discounts and rounds once", () => {
    expect(restockCost(10, 60, 10, false).debitCents).toBe(600);
    expect(restockCost(30, 60, 10, false).debitCents).toBe(1710);
    expect(restockCost(100, 60, 10, true)).toEqual({
      subtotalCents: 6000, bulkDiscountPercent: 10, supplierDiscount: true, debitCents: 4860,
    });
  });

  it("orders must be whole packs of 1–1,000 units", () => {
    expect(() => assertValidOrder(15, 10)).toThrow(RangeError);
    expect(() => assertValidOrder(0, 2)).toThrow(RangeError);
    expect(() => assertValidOrder(1002, 2)).toThrow(RangeError);
    expect(() => assertValidOrder(1000, 10)).not.toThrow();
  });

  it("inflation uses CPI_current / CPI_previous − 1, clamped to ±2%", () => {
    expect(inflateUnitCostCents(60, { current: "310.326", previous: "309.685" })).toBe(60);
    expect(inflateUnitCostCents(2600, { current: "400", previous: "300" })).toBe(2652); // clamped +2%
    expect(inflateUnitCostCents(2600, { current: "200", previous: "300" })).toBe(2548); // clamped −2%
    expect(inflateUnitCostCents(90, { current: "300", previous: "310" })).toBe(88); // clamped −2%: 88.2 → 88
    expect(inflateUnitCostCents(90, null)).toBe(90); // no new observation
  });

  it("platform fee is 8%; physical bill is $18 at turns 30, 60, ...", () => {
    expect(platformFeeCents(12600)).toBe(1008); // golden fixture Sticker Shop: $10.08
    expect(physicalMonthlyBillCents("physical", 30)).toBe(1800);
    expect(physicalMonthlyBillCents("physical", 29)).toBe(0);
    expect(physicalMonthlyBillCents("online", 60)).toBe(0);
  });

  it("FIFO consumes the oldest lots first and never debits again", () => {
    const lots = [{ units: 2, unitCostCents: 60 }, { units: 10, unitCostCents: 61 }];
    expect(consumeFifo(lots, 3)).toEqual({ cogsCents: 181, remaining: [{ units: 9, unitCostCents: 61 }] });
    expect(lots[0].units).toBe(2);
    expect(() => consumeFifo(lots, 13)).toThrow(RangeError);
  });

  it("contribution = gross − tax − COGS − platform fee − rent − $0 employees", () => {
    expect(businessContributionCents({
      grossSalesCents: 12600, salesTaxCents: 882, cogsCents: 3780, platformFeeCents: 1008, rentUtilitiesCents: 0,
    })).toBe(6930);
  });
});
