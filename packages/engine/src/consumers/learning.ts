// F27 / A.26 §3.4: per-business relationship and price-sensitivity learning.
// Operation order mirrors tests/fixtures/consumer_agents_reference.py (after the #73 fix: each
// shopper's own multipliers and P_buy). Results are quantized to NUMERIC(12,9) half-even (A.11).
import type { PurchaseProbability } from "./probability.js";
import { quantizeScore } from "./quantize.js";

/** Stable visitor reason codes (A.26 §3.5). */
export type VisitReasonCode =
  | "bought"
  | "price_rejected"
  | "over_budget"
  | "out_of_stock"
  | "service_capacity_full"
  | "business_closed";

const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));

/** Experience signal s: +1 fulfilled purchase, -1 intent lost to stock/capacity, 0 otherwise. */
export function experienceSignal(reason: VisitReasonCode): -1 | 0 | 1 {
  if (reason === "bought") return 1;
  if (reason === "out_of_stock" || reason === "service_capacity_full") return -1;
  return 0;
}

/** R_next = clamp(R + 0.02 * s, 0, 1), quantized. No visit (business_closed) leaves R unchanged. */
export function nextRelationship(relationship: number, reason: VisitReasonCode): number {
  if (reason === "business_closed") return relationship;
  const s = experienceSignal(reason);
  if (s === 0) return relationship;
  return quantizeScore(clamp(relationship + 0.02 * s, 0.0, 1.0));
}

/** Observed outcome y for the epsilon loss, or null when the outcome does not measure price preference. */
export function observedBuy(reason: VisitReasonCode): 0 | 1 | null {
  if (reason === "bought") return 1;
  if (reason === "price_rejected" || reason === "over_budget") return 0;
  return null;
}

/**
 * One gradient step on epsilon using the same P_buy (and multipliers) that generated the draw.
 * Step limited to ±5% of the current epsilon, then clamped to [0.30, 3.00], then quantized.
 */
export function nextEpsilon(epsilon: number, reason: VisitReasonCode, p: PurchaseProbability): number {
  const y = observedBuy(reason);
  if (y === null || !(p.pSource > 0 && p.pSource < 1)) return epsilon;
  const multiplier = p.mType * p.mRelationship;
  const pBuyRaw = p.pPrice * multiplier;
  const derivative =
    pBuyRaw > 0 && pBuyRaw < 1 ? multiplier * (p.pPrice / 1.2) * Math.log(p.pSource) : 0.0;
  const candidate = epsilon - 0.05 * (p.pBuy - y) * derivative;
  const maxMove = 0.05 * epsilon;
  const stepLimited = Math.max(epsilon - maxMove, Math.min(epsilon + maxMove, candidate));
  return quantizeScore(clamp(stepLimited, 0.3, 3.0));
}
