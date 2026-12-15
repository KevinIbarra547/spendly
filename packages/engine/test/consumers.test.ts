import { describe, expect, it } from "vitest";
import {
  INITIAL_EPSILON,
  INITIAL_RELATIONSHIP,
  ShopperConfigurationError,
  createShopperPool,
  experienceSignal,
  formatScore,
  nextEpsilon,
  nextRelationship,
  purchaseProbability,
  quantizeScore,
  type ShopperArchetype,
  type VisitReasonCode,
} from "../src/index.js";
import vectors from "./vectors/consumer-reference.json" with { type: "json" };

describe("createShopperPool (A.26 §3.6 test 1)", () => {
  const pool = createShopperPool();

  it("has exactly 100 agents with 40/40/20 archetype counts", () => {
    expect(pool).toHaveLength(100);
    const count = (a: ShopperArchetype) => pool.filter((s) => s.archetype === a).length;
    expect(count("bargain_hunter")).toBe(40);
    expect(count("loyal_regular")).toBe(40);
    expect(count("premium_buyer")).toBe(20);
  });

  it("uses fixed index ranges with no shuffle and epsilon 1.20", () => {
    pool.forEach((s, i) => {
      expect(s.agentIndex).toBe(i);
      expect(s.epsilon).toBe(1.2);
      const expected = i < 40 ? "bargain_hunter" : i < 80 ? "loyal_regular" : "premium_buyer";
      expect(s.archetype).toBe(expected);
    });
  });

  it("is deterministic and returns a fresh array each call", () => {
    const again = createShopperPool();
    expect(again).toEqual(pool);
    expect(again).not.toBe(pool);
    expect(INITIAL_EPSILON).toBe(1.2);
    expect(INITIAL_RELATIONSHIP).toBe(0.5);
  });
});

describe("purchaseProbability (F26, A.26 §3.6 tests 3–4)", () => {
  const archetypes: ShopperArchetype[] = ["bargain_hunter", "loyal_regular", "premium_buyer"];

  it("equals the source formula at epsilon 1.20 and R 0.50, including Loyal ×1.10", () => {
    for (const archetype of archetypes) {
      for (const pMaxCents of [100, 240, 400, 480]) {
        for (let priceCents = 0; priceCents <= pMaxCents + 10; priceCents += 7) {
          const p = purchaseProbability({ priceCents, pMaxCents, archetype, epsilon: 1.2, relationship: 0.5 });
          const source = Math.max(0, Math.min(1, 1 - (priceCents / pMaxCents) ** 2));
          const mType = archetype === "loyal_regular" ? 1.1 : 1.0;
          expect(p.pSource).toBe(source);
          expect(p.pPrice).toBe(source);
          expect(p.mRelationship).toBe(1);
          expect(p.pBuy).toBe(Math.min(1, source * mType));
        }
      }
    }
  });

  it("matches the F26 worked example (Loyal, p=120c, p_max=240c → 0.825)", () => {
    const p = purchaseProbability({
      priceCents: 120, pMaxCents: 240, archetype: "loyal_regular", epsilon: 1.2, relationship: 0.5,
    });
    expect(p.pSource).toBe(0.75);
    expect(p.pBuy).toBeCloseTo(0.825, 15);
  });

  it("lower epsilon gives higher P, higher epsilon lower P, for P_source in (0,1)", () => {
    for (const archetype of archetypes) {
      for (let priceCents = 1; priceCents < 240; priceCents += 13) {
        const at = (epsilon: number) =>
          purchaseProbability({ priceCents, pMaxCents: 240, archetype, epsilon, relationship: 0.5 }).pPrice;
        expect(at(0.3)).toBeGreaterThan(at(1.2));
        expect(at(1.2)).toBeGreaterThan(at(3.0));
      }
    }
  });

  it("handles the edges: p=0 gives 1 before modifiers, p >= p_max gives 0", () => {
    const zero = purchaseProbability({ priceCents: 0, pMaxCents: 100, archetype: "bargain_hunter", epsilon: 3, relationship: 0 });
    expect(zero.pSource).toBe(1);
    expect(zero.pPrice).toBe(1);
    expect(zero.pBuy).toBeCloseTo(0.9, 15);
    const atMax = purchaseProbability({ priceCents: 100, pMaxCents: 100, archetype: "loyal_regular", epsilon: 0.3, relationship: 1 });
    expect(atMax.pPrice).toBe(0);
    expect(atMax.pBuy).toBe(0);
  });

  it("clamps the final probability to 1", () => {
    const p = purchaseProbability({ priceCents: 0, pMaxCents: 240, archetype: "loyal_regular", epsilon: 1.2, relationship: 1 });
    expect(p.pBuy).toBe(1);
  });

  it("throws a configuration error when p_max <= 0", () => {
    for (const pMaxCents of [0, -100, Number.NaN]) {
      expect(() =>
        purchaseProbability({ priceCents: 100, pMaxCents, archetype: "bargain_hunter", epsilon: 1.2, relationship: 0.5 }),
      ).toThrow(ShopperConfigurationError);
    }
  });
});

describe("nextRelationship (F27, A.26 §3.6 test 5)", () => {
  it("bought +0.02, stockout/capacity −0.02, rejection unchanged", () => {
    expect(nextRelationship(0.5, "bought")).toBe(0.52);
    expect(nextRelationship(0.5, "out_of_stock")).toBe(0.48);
    expect(nextRelationship(0.5, "service_capacity_full")).toBe(0.48);
    expect(nextRelationship(0.5, "price_rejected")).toBe(0.5);
    expect(nextRelationship(0.5, "over_budget")).toBe(0.5);
    expect(nextRelationship(0.5, "business_closed")).toBe(0.5);
  });

  it("never leaves [0, 1]", () => {
    expect(nextRelationship(1, "bought")).toBe(1);
    expect(nextRelationship(0.99, "bought")).toBe(1);
    expect(nextRelationship(0, "out_of_stock")).toBe(0);
    expect(nextRelationship(0.01, "service_capacity_full")).toBe(0);
  });

  it("stays on the 0.02 grid after many updates (NUMERIC(12,9) quantization)", () => {
    let r = 0.5;
    for (let i = 0; i < 20; i++) r = nextRelationship(r, "bought");
    expect(r).toBe(0.9);
    expect(formatScore(r)).toBe("0.900000000");
  });

  it("maps reason codes to the experience signal", () => {
    const cases: [VisitReasonCode, number][] = [
      ["bought", 1], ["out_of_stock", -1], ["service_capacity_full", -1],
      ["price_rejected", 0], ["over_budget", 0], ["business_closed", 0],
    ];
    for (const [reason, s] of cases) expect(experienceSignal(reason)).toBe(s);
  });
});

describe("nextEpsilon (F27, A.26 §3.6 test 6)", () => {
  const loyal = (epsilon: number, priceCents = 120) =>
    purchaseProbability({ priceCents, pMaxCents: 240, archetype: "loyal_regular", epsilon, relationship: 0.5 });

  it("matches the reference script's final-probability gradient check", () => {
    // consumer_agents_reference.py: after_buy 1.1982694125329072, after_reject 1.2081584837734372.
    // A.11 quantizes to 9 places half-even.
    expect(nextEpsilon(1.2, "bought", loyal(1.2))).toBe(1.198269413);
    expect(nextEpsilon(1.2, "price_rejected", loyal(1.2))).toBe(1.208158484);
  });

  it("does not update for stockout, capacity or closed outcomes", () => {
    for (const reason of ["out_of_stock", "service_capacity_full", "business_closed"] as const) {
      expect(nextEpsilon(1.2, reason, loyal(1.2))).toBe(1.2);
    }
  });

  it("does not update when P_source is 0 or 1, or P_buy_raw is clamped", () => {
    expect(nextEpsilon(1.2, "over_budget", loyal(1.2, 240))).toBe(1.2);
    expect(nextEpsilon(1.2, "bought", loyal(1.2, 0))).toBe(1.2);
    const clamped = purchaseProbability({ priceCents: 10, pMaxCents: 240, archetype: "loyal_regular", epsilon: 1.2, relationship: 1 });
    expect(clamped.pPrice * clamped.mType * clamped.mRelationship).toBeGreaterThan(1);
    expect(nextEpsilon(1.2, "price_rejected", clamped)).toBe(1.2);
  });

  it("moves at most 5% per update and stays in [0.30, 3.00]", () => {
    const reasons = ["bought", "price_rejected"] as const;
    for (const start of [0.3, 0.31, 0.5, 1.2, 2.0, 2.9, 3.0]) {
      for (let priceCents = 1; priceCents < 240; priceCents += 11) {
        for (const reason of reasons) {
          const p = loyal(start, priceCents);
          const next = nextEpsilon(start, reason, p);
          expect(next).toBeGreaterThanOrEqual(0.3);
          expect(next).toBeLessThanOrEqual(3.0);
          expect(Math.abs(next - start)).toBeLessThanOrEqual(0.05 * start + 1e-9);
        }
      }
    }
  });

  it("buying lowers epsilon and rejecting raises it", () => {
    const p = loyal(1.2, 150);
    expect(nextEpsilon(1.2, "bought", p)).toBeLessThan(1.2);
    expect(nextEpsilon(1.2, "price_rejected", p)).toBeGreaterThan(1.2);
  });
});

describe("matches the golden reference step by step", () => {
  // P_buy may differ from CPython in the last binary digit: V8's Math.pow/Math.log and the C
  // library are not both correctly rounded. Across all 3,720 reference steps the difference is at
  // most 1 ulp, never changes a purchase draw, and disappears in the NUMERIC(12,9) quantization,
  // so the stored epsilon and relationship values must match exactly.
  const ULP_AT_ONE = 2 ** -52;

  it(`reproduces ${vectors.learningSteps.length} recorded visitor steps`, () => {
    for (const step of vectors.learningSteps) {
      const p = purchaseProbability({
        priceCents: step.price,
        pMaxCents: step.pmax,
        archetype: step.archetype as ShopperArchetype,
        epsilon: step.eps,
        relationship: step.rel,
      });
      const reason = step.reason as VisitReasonCode;
      const where = `${step.biz} turn ${step.turn} visitor ${step.vi}`;
      expect(Math.abs(p.pBuy - step.pBuy), where).toBeLessThanOrEqual(ULP_AT_ONE);
      expect(step.u < p.pBuy, where).toBe(step.u < step.pBuy);
      expect(nextEpsilon(step.eps, reason, p), where).toBe(step.epsAfter);
      expect(nextRelationship(step.rel, reason), where).toBe(step.relAfter);
    }
  });
});

describe("quantizeScore / formatScore (A.11 NUMERIC(12,9), half-even)", () => {
  it.each([
    [1.2, 1.2, "1.200000000"],
    [0.5 + 0.02 + 0.02, 0.54, "0.540000000"],
    [1.1982694125329072, 1.198269413, "1.198269413"],
    [0.1 + 0.2, 0.3, "0.300000000"],
    [2.9999999995, 2.999999999, "2.999999999"],
    [5e-10, 1e-9, "0.000000001"],
    [1.5e-9, 1e-9, "0.000000001"],
    [3, 3, "3.000000000"],
    [0, 0, "0.000000000"],
  ])("%s → %s", (input, expected, text) => {
    // Expected values from Python Decimal(x).quantize(Decimal("1e-9"), ROUND_HALF_EVEN).
    expect(quantizeScore(input)).toBe(expected);
    expect(formatScore(input)).toBe(text);
  });

  it("rejects negative and non-finite values", () => {
    expect(() => quantizeScore(-0.1)).toThrow(RangeError);
    expect(() => quantizeScore(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
