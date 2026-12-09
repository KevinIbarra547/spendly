// Pure engine formulas (SPEC Section 4, Appendix A). Integer cents in and out unless noted.
import { roundDiv, roundCents, pct } from "./money.ts";
import { ARCHETYPE_MAX_CENTS, type Archetype } from "./catalog.ts";

export const clamp = (x: number, lo: number, hi: number): number => Math.min(Math.max(x, lo), hi);

/** k(t) = ceil(t/7): seven-turn week index. */
export const week = (t: number): number => Math.ceil(t / 7);

// F2 — overdraft fee: $5 at the fee stage if a crossing happened and this week has no fee yet.
export const OVERDRAFT_FEE_CENTS = 500;
export const crossesBelowZero = (before: number, after: number): boolean => before >= 0 && after < 0;
export function overdraftFee(pendingCrossing: boolean, lastFeeWeek: number | null, turn: number): number {
  return pendingCrossing && lastFeeWeek !== week(turn) ? OVERDRAFT_FEE_CENTS : 0;
}

// F3 — weekly negative-balance interest, r = 0.12 a year: round(-W × 0.12 / 52) = round(-W × 12 / 5200).
export function negativeInterest(walletCents: number, turn: number): number {
  if (turn % 7 !== 0 || walletCents >= 0) return 0;
  return roundDiv(-walletCents * 12, 5200);
}

// F4 — Fresh Start: credit -W when W ≤ −$200 and uses remain (Free 3, Premium 5).
export const FRESH_START_THRESHOLD_CENTS = -20000;
export function freshStartCredit(walletCents: number, usesConsumed: number, limit: number): number {
  return walletCents <= FRESH_START_THRESHOLD_CENTS && usesConsumed < limit ? -walletCents : 0;
}

// F5 — chance event trigger and tier.
export type Tier = "common" | "uncommon" | "rare";
export const eventFires = (u1: number): boolean => u1 < 0.1;
export const eventTier = (u2: number): Tier => (u2 < 0.6 ? "common" : u2 < 0.9 ? "uncommon" : "rare");

// F6/F14 — sales tax 7%; F15 — online platform fee 8%.
export const salesTax = (grossCents: number): number => pct(grossCents, 7);
export const platformFee = (onlineGrossCents: number): number => pct(onlineGrossCents, 8);
export const PHYSICAL_MONTHLY_BILL_CENTS = 1800;

// F8 — quiz pass: ceil(0.70 × n) correct.
export const requiredCorrect = (n: number): number => Math.ceil((70 * n) / 100);
export const quizPassed = (n: number, correct: number): boolean => correct >= requiredCorrect(n);

// F15 — unit supply cost, bulk discount and restock debit.
export const initialUnitCost = (defaultPriceCents: number, costRatioPct: number): number =>
  roundDiv(defaultPriceCents * costRatioPct, 100);
export const bulkDiscountPct = (units: number): number => (units >= 100 ? 10 : units >= 25 ? 5 : 0);
/** round(X × (1 − δ) × φ), φ = 0.90 when Supplier Discount fired. Exact rational, rounded once. */
export function restockDebit(units: number, unitCostCents: number, supplierDiscount: boolean): number {
  const x = units * unitCostCents;
  return roundDiv(x * (100 - bulkDiscountPct(units)) * (supplierDiscount ? 90 : 100), 10000);
}
/** Month-end supply inflation: monthly CPI change clamped to [−2%, +2%]. */
export const inflateUnitCost = (unitCostCents: number, monthlyChange: number): number =>
  roundCents(unitCostCents * (1 + clamp(monthlyChange, -0.02, 0.02)));

// F16 — break-even units (Stretch). Money in dollars here, as in the spec.
export function breakEvenUnits(price: number, variableCost: number, taxPerUnit: number, fixedCosts: number): number {
  const m = price - variableCost - taxPerUnit;
  return m > 0 ? Math.ceil(fixedCosts / m) : Infinity;
}

// F23 — loan amortization (A.3).
export interface Installment { month: number; openingCents: number; interestCents: number; principalCents: number; paymentCents: number; }
export interface LoanSchedule { paymentCents: number; rows: Installment[]; }
export function amortize(principalCents: number, aprBps: number, months: number): LoanSchedule {
  const i = aprBps / 10000 / 12;
  const payment = roundCents((principalCents * i) / (1 - (1 + i) ** -months));
  const rows: Installment[] = [];
  let open = principalCents;
  for (let k = 1; k <= months; k++) {
    const interest = roundDiv(open * aprBps, 120000);
    const pay = k === months ? open + interest : payment;
    rows.push({ month: k, openingCents: open, interestCents: interest, principalCents: pay - interest, paymentCents: pay });
    open -= pay - interest;
  }
  return { paymentCents: payment, rows };
}
export const PERSONAL_LOAN = { principalCents: 5000, aprBps: 1200, months: 6 } as const;
export const BUSINESS_LOAN = { principalCents: 10000, aprBps: 800, months: 6 } as const;

// F24 — savings jar monthly interest: round(J0 × APR / 12). Basic 1%, Locked 3%.
export const JAR_APR_BPS = { basic: 100, locked: 300 } as const;
export const jarInterest = (openingCents: number, aprBps: number): number => roundDiv(openingCents * aprBps, 120000);

// F26 — individual shopper buy chance.
export interface BuyChance { pMax: number; pSource: number; pPrice: number; mType: number; mRel: number; pRaw: number; pBuy: number; }
export function buyChance(priceCents: number, archetype: Archetype, scale: number, epsilon = 1.2, relationship = 0.5): BuyChance {
  const pMax = roundCents(ARCHETYPE_MAX_CENTS[archetype] * scale);
  const pSource = clamp(1 - (priceCents / pMax) ** 2, 0, 1);
  const pPrice = pSource > 0 ? pSource ** (epsilon / 1.2) : 0;
  const mType = archetype === "loyal" ? 1.1 : 1.0;
  const mRel = 0.9 + 0.2 * relationship;
  const pRaw = pPrice * mType * mRel;
  return { pMax, pSource, pPrice, mType, mRel, pRaw, pBuy: clamp(pRaw, 0, 1) };
}

// F27 / M4 — relationship and price-sensitivity learning.
export type Outcome = "bought" | "rejected" | "soldOut";
export const ETA_R = 0.02, ETA_EPS = 0.05, MAX_EPS_MOVE = 0.05;
export function nextRelationship(r: number, outcome: Outcome): number {
  const s = outcome === "bought" ? 1 : outcome === "soldOut" ? -1 : 0;
  return clamp(r + ETA_R * s, 0, 1);
}
/** No ε update on a stockout after intent (M4) or when P_src is 0 or 1. */
export function nextEpsilon(epsilon: number, outcome: Outcome, c: BuyChance): number {
  if (outcome === "soldOut" || !(c.pSource > 0 && c.pSource < 1)) return epsilon;
  const y = outcome === "bought" ? 1 : 0;
  const m = c.mType * c.mRel;
  const d = c.pRaw > 0 && c.pRaw < 1 ? m * (c.pPrice / 1.2) * Math.log(c.pSource) : 0;
  const raw = epsilon - ETA_EPS * (c.pBuy - y) * d;
  const step = clamp(raw, epsilon * (1 - MAX_EPS_MOVE), epsilon * (1 + MAX_EPS_MOVE));
  return clamp(step, 0.3, 3.0);
}
