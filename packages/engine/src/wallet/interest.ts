// F3. Negative-balance interest (SPEC.md Section 4).
//   on turns 7, 14, 21, ...: interest = round_to_cents(|end_of_turn_negative_balance| × 0.12 / 52)
// Returned as a positive charge in cents; the caller posts it as a `debt_interest` debit.
// Out of scope here: Fresh Start stopping interest (F4) and ledger posting/turn order (turn engine cards).
import { assertCents, roundRatioHalfAwayFromZero } from "../money/rounding.js";

/** r_annual = 12% = 12/100; r_week = r_annual / 52 → exact fraction 12 / 5200. */
const R_WEEK_NUMERATOR = 12n;
const R_WEEK_DENOMINATOR = 100n * 52n;

export function weeklyDebtInterestCents(endOfTurnCents: number, turn: number): number {
  assertCents(endOfTurnCents, "endOfTurnCents");
  if (!Number.isSafeInteger(turn) || turn < 1) {
    throw new RangeError(`turn must be a positive integer, got ${String(turn)}`);
  }
  if (turn % 7 !== 0 || endOfTurnCents >= 0) return 0;
  const owed = BigInt(-endOfTurnCents);
  return Number(roundRatioHalfAwayFromZero(owed * R_WEEK_NUMERATOR, R_WEEK_DENOMINATOR));
}
