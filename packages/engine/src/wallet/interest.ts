// F3. Negative-balance interest (SPEC.md Section 4, F3).
// On turns 7, 14, 21, ...: interest_charge = round_to_cents(abs(end_of_turn_negative_balance) x 0.12 / 52),
// posted as a wallet debit. No interest when the balance is zero or positive.
// 0.12 / 52 is applied exactly as the fraction 12 / 5200, then rounded once with the D2 helper.

import { assertCents } from "../money/cents.js";
import { roundRatioToCents } from "../money/rounding.js";

const ANNUAL_RATE_PERCENT = 12n; // r_annual = 12%
const WEEKS_PER_YEAR = 52n; // r_week = r_annual / 52
const TURNS_PER_WEEK = 7; // charged on turns divisible by 7

/**
 * Returns the weekly debt-interest charge in cents (a positive number, to be posted as a `debt_interest` debit),
 * or 0 when no interest is due.
 */
export function weeklyDebtInterestCents(endOfTurnCents: number, turn: number): number {
  assertCents(endOfTurnCents, "endOfTurnCents");
  if (!Number.isSafeInteger(turn) || turn < 1) {
    throw new RangeError(`turn must be a positive integer, got ${String(turn)}`);
  }
  if (endOfTurnCents >= 0 || turn % TURNS_PER_WEEK !== 0) return 0;
  const owed = BigInt(-endOfTurnCents);
  return roundRatioToCents(owed * ANNUAL_RATE_PERCENT, 100n * WEEKS_PER_YEAR);
}
