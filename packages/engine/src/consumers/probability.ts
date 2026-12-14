// F26 / A.26 §3.3: individual shopper purchase probability.
// Floating-point operation order mirrors tests/fixtures/consumer_agents_reference.py so the
// engine reproduces the golden reference bit for bit.
import type { ShopperArchetype } from "./archetype.js";

/** Thrown when a catalog/configuration value makes the turn invalid (e.g. p_max <= 0). */
export class ShopperConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShopperConfigurationError";
  }
}

export interface PurchaseProbabilityInput {
  /** Player selling price p, integer cents. */
  priceCents: number;
  /** Archetype maximum after the business price scale, p_max, integer cents. */
  pMaxCents: number;
  archetype: ShopperArchetype;
  epsilon: number;
  relationship: number;
}

export interface PurchaseProbability {
  pSource: number;
  pPrice: number;
  mType: number;
  mRelationship: number;
  /** Final probability used for the consumer-purchase draw. */
  pBuy: number;
}

const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));

export const LOYAL_REGULAR_MULTIPLIER = 1.1;

export function archetypeMultiplier(archetype: ShopperArchetype): number {
  return archetype === "loyal_regular" ? LOYAL_REGULAR_MULTIPLIER : 1.0;
}

export function relationshipMultiplier(relationship: number): number {
  return 0.9 + 0.2 * relationship;
}

/** F26: P_source, P_price, multipliers and the clamped P_buy. */
export function purchaseProbability(input: PurchaseProbabilityInput): PurchaseProbability {
  const { priceCents, pMaxCents, archetype, epsilon, relationship } = input;
  if (!Number.isFinite(pMaxCents) || pMaxCents <= 0) {
    throw new ShopperConfigurationError(`p_max must be positive, got ${pMaxCents}`);
  }
  if (!Number.isSafeInteger(priceCents) || priceCents < 0) {
    throw new RangeError(`priceCents must be a non-negative integer, got ${priceCents}`);
  }
  const ratio = priceCents / pMaxCents;
  const pSource = clamp(1.0 - ratio * ratio, 0.0, 1.0);
  const pPrice = pSource > 0 ? pSource ** (epsilon / 1.2) : 0.0;
  const mType = archetypeMultiplier(archetype);
  const mRelationship = relationshipMultiplier(relationship);
  const pBuy = clamp(pPrice * mType * mRelationship, 0.0, 1.0);
  return { pSource, pPrice, mType, mRelationship, pBuy };
}
