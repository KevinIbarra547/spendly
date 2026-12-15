// F6/F14 sales tax, F7 source buy chance, F13 gross revenue (SPEC.md Section 4, A.2).
import type { ShopperArchetype } from "../consumers/archetype.js";
import { ShopperConfigurationError } from "../consumers/probability.js";
import { assertCents, roundRatioHalfAwayFromZero } from "../money/rounding.js";

export const SALES_TAX_PERCENT = 7;

function assertNonNegativeInteger(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, got ${value}`);
  }
}

/** F13: gross = selling price × units/jobs sold, summed over customer types. */
export function grossRevenueCents(priceCents: number, unitsSold: readonly number[]): number {
  assertCents(priceCents, "priceCents");
  let units = 0;
  unitsSold.forEach((u, i) => {
    assertNonNegativeInteger(`unitsSold[${i}]`, u);
    units += u;
  });
  const gross = priceCents * units;
  assertCents(gross, "gross");
  return gross;
}

/** F6/F14: one sales-tax posting per business per turn = round(gross × 7%). */
export function salesTaxCents(grossCents: number): number {
  assertCents(grossCents, "grossCents");
  if (grossCents < 0) throw new RangeError("gross sales cannot be negative");
  return Number(roundRatioHalfAwayFromZero(BigInt(grossCents) * BigInt(SALES_TAX_PERCENT), 100n));
}

const MILLION = 1_000_000n;

/**
 * F7 source buy chance (= F26 at epsilon 1.20, relationship 0.50) as exact integer millionths,
 * rounded half away from zero (A.25 lab convention):
 *   clamp(1 − (p / p_max)^2, 0, 1), × 1.10 for Loyal Regular, clamp to 1.
 */
export function sourceBuyChanceMillionths(priceCents: number, pMaxCents: number, archetype: ShopperArchetype): number {
  if (!Number.isSafeInteger(pMaxCents) || pMaxCents <= 0) {
    throw new ShopperConfigurationError(`p_max must be a positive integer number of cents, got ${pMaxCents}`);
  }
  assertNonNegativeInteger("priceCents", priceCents);
  const p = BigInt(priceCents);
  const m = BigInt(pMaxCents);
  let num = m * m - p * p; // P = num / den
  let den = m * m;
  if (num <= 0n) return 0;
  if (archetype === "loyal_regular") {
    num *= 11n;
    den *= 10n;
  }
  if (num >= den) return 1_000_000;
  return Number(roundRatioHalfAwayFromZero(num * MILLION, den));
}
