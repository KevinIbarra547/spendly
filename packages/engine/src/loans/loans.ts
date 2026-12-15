// F23 loan amortization and early payoff (SPEC.md Section 4, A.3). Exact rational arithmetic, rounded to cents.
import { assertCents, roundRatioHalfAwayFromZero } from "../money/rounding.js";

export interface LoanTerms {
  principalCents: number;
  /** APR in basis points (12% → 1200). */
  aprBps: number;
  termMonths: number;
}

export const PERSONAL_LOAN: LoanTerms = { principalCents: 5000, aprBps: 1200, termMonths: 6 };
export const BUSINESS_LOAN: LoanTerms = { principalCents: 10000, aprBps: 800, termMonths: 6 };

/** Monthly rate = APR / 12 = aprBps / 120000. */
const RATE_DEN = 120000n;

function assertTerms({ principalCents, aprBps, termMonths }: LoanTerms): void {
  assertCents(principalCents, "principalCents");
  if (principalCents <= 0) throw new RangeError("principal must be positive");
  if (!Number.isSafeInteger(aprBps) || aprBps < 0) throw new RangeError(`aprBps must be a non-negative integer, got ${aprBps}`);
  if (!Number.isSafeInteger(termMonths) || termMonths < 1) throw new RangeError(`termMonths must be a positive integer, got ${termMonths}`);
}

/**
 * scheduled_payment = round(P × r / (1 − (1 + r)^−n)), r = a/b:
 *   = round(P × a × (b + a)^n / (b × ((b + a)^n − b^n)))
 */
export function scheduledPaymentCents(terms: LoanTerms): number {
  assertTerms(terms);
  const P = BigInt(terms.principalCents);
  const n = BigInt(terms.termMonths);
  if (terms.aprBps === 0) return Number(roundRatioHalfAwayFromZero(P, n));
  const a = BigInt(terms.aprBps);
  const b = RATE_DEN;
  const grown = (b + a) ** n;
  return Number(roundRatioHalfAwayFromZero(P * a * grown, b * (grown - b ** n)));
}

/** monthly_interest = round(opening principal × APR / 12). */
export function monthlyInterestCents(openingPrincipalCents: number, aprBps: number): number {
  assertCents(openingPrincipalCents, "openingPrincipalCents");
  return Number(roundRatioHalfAwayFromZero(BigInt(openingPrincipalCents) * BigInt(aprBps), RATE_DEN));
}

export interface Installment {
  month: number;
  openingPrincipalCents: number;
  interestCents: number;
  principalCents: number;
  paymentCents: number;
  closingPrincipalCents: number;
}

/** Full schedule; the final installment is opening principal + interest, so the balance ends at exactly 0. */
export function amortizationSchedule(terms: LoanTerms): Installment[] {
  const payment = scheduledPaymentCents(terms);
  const rows: Installment[] = [];
  let opening = terms.principalCents;
  for (let month = 1; month <= terms.termMonths; month++) {
    const interest = monthlyInterestCents(opening, terms.aprBps);
    const pay = month === terms.termMonths ? opening + interest : payment;
    const principal = pay - interest;
    rows.push({
      month,
      openingPrincipalCents: opening,
      interestCents: interest,
      principalCents: principal,
      paymentCents: pay,
      closingPrincipalCents: opening - principal,
    });
    opening -= principal;
  }
  return rows;
}

/** First due turn: the first month-end turn (30, 60, 90, ...) at or after the creation turn. */
export function firstDueTurn(creationTurn: number): number {
  if (!Number.isSafeInteger(creationTurn) || creationTurn < 1) {
    throw new RangeError(`creationTurn must be a positive integer, got ${creationTurn}`);
  }
  return Math.ceil(creationTurn / 30) * 30;
}

/** Early payoff outside month-end: principal + round(principal × APR × elapsed_turns / 360). */
export function earlyPayoffCents(outstandingPrincipalCents: number, aprBps: number, elapsedTurns: number): number {
  assertCents(outstandingPrincipalCents, "outstandingPrincipalCents");
  if (!Number.isSafeInteger(elapsedTurns) || elapsedTurns < 0) {
    throw new RangeError(`elapsedTurns must be a non-negative integer, got ${elapsedTurns}`);
  }
  const interest = roundRatioHalfAwayFromZero(
    BigInt(outstandingPrincipalCents) * BigInt(aprBps) * BigInt(elapsedTurns),
    10000n * 360n,
  );
  return outstandingPrincipalCents + Number(interest);
}
