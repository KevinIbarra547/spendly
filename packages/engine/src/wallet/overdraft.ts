// F2 overdraft fee and F4 Fresh Start (SPEC.md Section 4, A.3).
import { assertCents } from "../money/rounding.js";

export const OVERDRAFT_FEE_CENTS = 500;
export const FRESH_START_THRESHOLD_CENTS = -20000;
export const FRESH_START_LIMIT = { free: 3, premium: 5 } as const;
export type Entitlement = keyof typeof FRESH_START_LIMIT;

function assertTurn(turn: number): void {
  if (!Number.isSafeInteger(turn) || turn < 1) throw new RangeError(`turn must be a positive integer, got ${turn}`);
}

/** Seven-turn week index: turns 1–7 → 1, 8–14 → 2, ... */
export function weekOfTurn(turn: number): number {
  assertTurn(turn);
  return Math.ceil(turn / 7);
}

/** F2: a debit sets the crossing flag only when it moves the wallet from >= 0 to < 0. */
export function crossesBelowZero(balanceBeforeCents: number, balanceAfterCents: number): boolean {
  assertCents(balanceBeforeCents, "balanceBeforeCents");
  assertCents(balanceAfterCents, "balanceAfterCents");
  return balanceBeforeCents >= 0 && balanceAfterCents < 0;
}

/**
 * F2 fee stage: $5 when a crossing is pending and no fee was charged this week, else 0.
 * The caller clears the pending flag after this stage either way.
 */
export function overdraftFeeCents(pendingCrossing: boolean, lastFeeWeek: number | null, turn: number): number {
  return pendingCrossing && lastFeeWeek !== weekOfTurn(turn) ? OVERDRAFT_FEE_CENTS : 0;
}

export interface FreshStartResult {
  /** Credit that brings the wallet to $0.00 (0 when no reset happens). */
  creditCents: number;
  usesConsumedAfter: number;
  /** True when the wallet qualified but no use remained ("No Fresh Starts remaining"). */
  noUsesRemaining: boolean;
}

/** F4: at <= −$200 with a use remaining, credit back to $0 and consume one use. */
export function freshStart(
  endOfTurnWalletCents: number,
  usesConsumed: number,
  entitlement: Entitlement,
): FreshStartResult {
  assertCents(endOfTurnWalletCents, "endOfTurnWalletCents");
  if (!Number.isSafeInteger(usesConsumed) || usesConsumed < 0) {
    throw new RangeError(`usesConsumed must be a non-negative integer, got ${usesConsumed}`);
  }
  const qualifies = endOfTurnWalletCents <= FRESH_START_THRESHOLD_CENTS;
  const hasUse = usesConsumed < FRESH_START_LIMIT[entitlement];
  if (qualifies && hasUse) {
    return { creditCents: -endOfTurnWalletCents, usesConsumedAfter: usesConsumed + 1, noUsesRemaining: false };
  }
  return { creditCents: 0, usesConsumedAfter: usesConsumed, noUsesRemaining: qualifies && !hasUse };
}
