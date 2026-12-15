/**
 * Shop-state derivation for the world playback (SPEC.md BU6 AC 7).
 *
 * Pure and DOM-free, like playback.ts. It derives only what the world shows:
 * whether the shop plays back as open or closed, and whether this turn is a
 * "bills due" turn. Every input is an engine field — the engine's reason
 * codes and turn number are the only truth; this module computes no money,
 * inventory or business decisions (apps/web/src/world/AGENTS.md).
 */

import type { VisitPlaybackItem } from '@spendly/contracts';

/** Reused so malformed data takes the same Real-life-summary fallback path (BU6 AC 10). */
import { PlaybackValidationError } from './playback';

/** Whether the world shows the shop open or closed during a day's playback. */
export type ShopOpenState = 'open' | 'closed';

/**
 * The turns with a "bills due" moment (BU6 AC 7: turns 30, 60, 90). Exactly
 * these three — the spec names them, and no recurrence beyond 90 is specified.
 */
export const BILLS_DUE_TURNS: readonly number[] = [30, 60, 90];

/**
 * Derives the shop's open/closed state for one day from the engine's visit
 * playback (BU6 AC 7, driven by the AC 1 input). The shop plays back closed
 * only when every visitor the engine reported carries `business_closed` —
 * any other reason code means the engine served someone that day.
 * Empty playback never reaches here (validation rejects it), but the guard
 * keeps the derivation total.
 */
export function deriveShopOpenState(visitors: readonly VisitPlaybackItem[]): ShopOpenState {
  if (visitors.length === 0) {
    throw new PlaybackValidationError('Cannot derive shop state from an empty visitPlayback list');
  }
  const closed = visitors.every((item) => item.reasonCode === 'business_closed');
  return closed ? 'closed' : 'open';
}

/**
 * Whether this turn carries the "bills due" moment (BU6 AC 7). True only for
 * exactly turns 30, 60 and 90. `undefined` (no turn number supplied — the
 * mock playback may omit it) is never a bills-due turn.
 */
export function isBillsDueTurn(turnNumber: number | undefined): boolean {
  return turnNumber !== undefined && BILLS_DUE_TURNS.includes(turnNumber);
}
