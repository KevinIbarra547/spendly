/**
 * MOCK DATA — labelled placeholder day result for the world-dev page.
 *
 * Everything here is made up from the Appendix A.2 Sticker Shop defaults
 * (8 visitors/day) purely so the BU6 playback machine has something to play.
 * None of it is a game result, nothing is posted anywhere, and it is replaced
 * wholesale by Ethan's `AdvanceTurnResponse.visitPlayback` (A.22) when the
 * engine API exists. The types come from @spendly/contracts (A.22) — see playback.ts.
 */

import type { VisitPlaybackItem } from '@spendly/contracts';

/**
 * One deterministic mock day: 8 visitors covering every `ConsumerReasonCode`
 * except `service_capacity_full` (that one is exercised by the unit tests,
 * since a make-goods Sticker Shop day cannot produce it).
 */
export const MOCK_VISIT_PLAYBACK: readonly VisitPlaybackItem[] = [
  { visitorIndex: 0, archetype: 'bargain_hunter', reasonCode: 'bought', units: 1 },
  { visitorIndex: 1, archetype: 'loyal_regular', reasonCode: 'bought', units: 2 },
  { visitorIndex: 2, archetype: 'premium_buyer', reasonCode: 'price_rejected', units: 0 },
  { visitorIndex: 3, archetype: 'bargain_hunter', reasonCode: 'bought', units: 1 },
  { visitorIndex: 4, archetype: 'loyal_regular', reasonCode: 'over_budget', units: 0 },
  { visitorIndex: 5, archetype: 'premium_buyer', reasonCode: 'out_of_stock', units: 0 },
  { visitorIndex: 6, archetype: 'bargain_hunter', reasonCode: 'bought', units: 1 },
  { visitorIndex: 7, archetype: 'loyal_regular', reasonCode: 'business_closed', units: 0 },
];

/** Mock turn id — seeds the visual variety (BU6 AC 9). */
export const MOCK_TURN_ID = 'mock-turn-001';

/** Mock turn number for the default open day — not a bills-due turn (BU6 AC 7). */
export const MOCK_TURN_NUMBER = 12;

/**
 * Mock closed day: every visitor the engine "reported" was turned away by
 * `business_closed`, so the world plays the shop as closed (BU6 AC 7).
 */
export const MOCK_CLOSED_VISIT_PLAYBACK: readonly VisitPlaybackItem[] = [
  { visitorIndex: 0, archetype: 'bargain_hunter', reasonCode: 'business_closed', units: 0 },
  { visitorIndex: 1, archetype: 'loyal_regular', reasonCode: 'business_closed', units: 0 },
  { visitorIndex: 2, archetype: 'premium_buyer', reasonCode: 'business_closed', units: 0 },
];

/**
 * Mock bills-due day: the open day replayed on a bills-due turn, so the
 * world shows the bills-due placard (BU6 AC 7).
 */
export const MOCK_BILLS_DUE_TURN_NUMBER = 30;
