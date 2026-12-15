// F24 savings-jar interest and maturity (SPEC.md Section 4, A.3).
// Out of scope here: the pro-rata split of Locked-jar interest across deposit lots (A.3), a follow-up card.
import { assertCents, roundRatioHalfAwayFromZero } from "../money/rounding.js";

export type JarType = "basic" | "locked";

/** APR in basis points: Basic 1%, Locked 3%. */
export const JAR_APR_BPS: Readonly<Record<JarType, number>> = { basic: 100, locked: 300 };
export const LOCKED_DEPOSIT_TURNS = 90;
export const MIN_JAR_DEPOSIT_CENTS = 100;

/** monthly_interest = round(balance at the start of the 30-turn period × APR / 12). */
export function jarMonthlyInterestCents(openingPeriodBalanceCents: number, jar: JarType): number {
  assertCents(openingPeriodBalanceCents, "openingPeriodBalanceCents");
  if (openingPeriodBalanceCents < 0) throw new RangeError("a jar balance cannot be negative");
  return Number(roundRatioHalfAwayFromZero(BigInt(openingPeriodBalanceCents) * BigInt(JAR_APR_BPS[jar]), 120000n));
}

/** Locked deposit maturity turn = deposit turn + 90. */
export function lockedMaturityTurn(depositTurn: number): number {
  if (!Number.isSafeInteger(depositTurn) || depositTurn < 1) {
    throw new RangeError(`depositTurn must be a positive integer, got ${depositTurn}`);
  }
  return depositTurn + LOCKED_DEPOSIT_TURNS;
}

/** Minimum deposit is $1.00; there is no maximum. */
export function isValidJarDeposit(amountCents: number): boolean {
  return Number.isSafeInteger(amountCents) && amountCents >= MIN_JAR_DEPOSIT_CENTS;
}

export interface LockedLot {
  depositTurn: number;
  /** Remaining principal + remaining interest in this lot. */
  valueCents: number;
}

/** Basic: any amount up to the balance. Locked: up to the value of lots whose maturity turn has been reached. */
export function withdrawalAllowed(
  jar: JarType,
  requestedCents: number,
  state: { balanceCents: number; lots?: readonly LockedLot[]; currentTurn: number },
): boolean {
  assertCents(requestedCents, "requestedCents");
  if (requestedCents <= 0) return false;
  if (jar === "basic") return requestedCents <= state.balanceCents;
  const matured = (state.lots ?? [])
    .filter((lot) => lockedMaturityTurn(lot.depositTurn) <= state.currentTurn)
    .reduce((sum, lot) => sum + lot.valueCents, 0);
  return requestedCents <= matured;
}
