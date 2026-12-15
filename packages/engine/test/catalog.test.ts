import { describe, expect, it } from "vitest";
import {
  BUSINESS_TEMPLATES,
  defaultPriceCents,
  findTemplate,
  initialUnitCostCents,
  maxPriceCents,
  priceRangeCents,
} from "../src/index.js";

// A.2 MVP catalog: [#, name, default price cents].
const DEFAULT_PRICES: [number, string, number][] = [
  [1, "Sticker Shop", 200], [2, "Candle Studio", 300], [3, "T-Shirt Printing", 600], [4, "Soap Maker", 400],
  [5, "Lemonade Stand", 200], [6, "Baked Goods Stand", 300], [7, "Sneaker Resale", 4000], [8, "Book Resale", 600],
  [9, "Vintage Clothing", 1000], [10, "Toy Resale", 800], [11, "Tech Accessories", 1200], [12, "Plant Nursery", 400],
  [13, "Tutoring", 400], [14, "Graphic Design Studio", 800], [15, "Pet Sitting", 400], [16, "Lawn Care", 400],
  [17, "Car Wash", 400], [18, "Bicycle Repair", 600],
];

describe("A.2 business catalog", () => {
  it("has the 18 MVP templates in catalog order", () => {
    expect(BUSINESS_TEMPLATES.map((t) => [t.catalogId, t.name])).toEqual(DEFAULT_PRICES.map(([id, name]) => [id, name]));
  });

  it.each(DEFAULT_PRICES)("#%i %s default price is %i cents", (id, _name, cents) => {
    expect(defaultPriceCents(findTemplate(id))).toBe(cents);
  });

  it("goods have packs (make 10, resell 2) and services have a job cap", () => {
    for (const t of BUSINESS_TEMPLATES) {
      if (t.baseType === "service") {
        expect(t.packUnits).toBeNull();
        expect(t.jobsPerDayCap).toBe(t.model === "online" ? 3 : 2);
      } else {
        expect(t.jobsPerDayCap).toBeNull();
        expect(t.packUnits).toBe(t.baseType === "make_goods" ? 10 : 2);
      }
    }
  });

  it("scales customer max prices exactly (Candle Studio 1.5×)", () => {
    const candle = findTemplate(2);
    expect(maxPriceCents("bargain_hunter", candle)).toBe(150);
    expect(maxPriceCents("loyal_regular", candle)).toBe(360);
    expect(maxPriceCents("premium_buyer", candle)).toBe(600);
  });

  it("price range is $0.01 to 200% of the scaled Premium max", () => {
    expect(priceRangeCents(findTemplate(1))).toEqual({ minCents: 1, maxCents: 800 });
    expect(priceRangeCents(findTemplate(7))).toEqual({ minCents: 1, maxCents: 16000 });
  });

  it("initial unit cost: make 30%, resell 65%, service 0%", () => {
    expect(initialUnitCostCents(findTemplate(1))).toBe(60);
    expect(initialUnitCostCents(findTemplate(2))).toBe(90);
    expect(initialUnitCostCents(findTemplate(7))).toBe(2600);
    expect(initialUnitCostCents(findTemplate(8))).toBe(390);
    expect(initialUnitCostCents(findTemplate(13))).toBe(0);
  });

  it("rejects an unknown catalog id (Stretch rows 19–20 are not MVP)", () => {
    expect(() => findTemplate(19)).toThrow(RangeError);
  });
});
