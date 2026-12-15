// Unit tests for the BU6 AC 7 shop-state derivation (open/closed from the
// engine's reason codes, bills-due on exactly turns 30/60/90) and its wiring
// into the playback plan.
// MOCK DATA: the visitPlayback items below are made-up test values that only
// exercise the derivation. They are not game results.
import { describe, expect, it } from 'vitest';

import {
  buildPlaybackPlan,
  PlaybackValidationError,
  type PlaybackInput,
  type VisitPlaybackItem,
} from '../src/world/playback';
import { BILLS_DUE_TURNS, deriveShopOpenState, isBillsDueTurn } from '../src/world/shop-state';
import {
  MOCK_BILLS_DUE_TURN_NUMBER,
  MOCK_CLOSED_VISIT_PLAYBACK,
  MOCK_TURN_ID,
  MOCK_TURN_NUMBER,
  MOCK_VISIT_PLAYBACK,
} from '../src/world/mock-playback';

function visitor(visitorIndex: number, reasonCode: VisitPlaybackItem['reasonCode']): VisitPlaybackItem {
  return { visitorIndex, archetype: 'bargain_hunter', reasonCode, units: reasonCode === 'bought' ? 1 : 0 };
}

describe('shop open/closed derivation (BU6 AC 7)', () => {
  it('a day where every visitor was turned away closed plays back closed', () => {
    expect(deriveShopOpenState([...MOCK_CLOSED_VISIT_PLAYBACK])).toBe('closed');
    expect(deriveShopOpenState([visitor(0, 'business_closed')])).toBe('closed');
  });

  it('any served or reacting visitor means the shop was open', () => {
    const reasons = ['bought', 'price_rejected', 'over_budget', 'out_of_stock', 'service_capacity_full'] as const;
    for (const reason of reasons) {
      expect(deriveShopOpenState([visitor(0, reason)]), reason).toBe('open');
    }
  });

  it('one closed visitor in an otherwise open day does not close the shop', () => {
    // The default mock day mixes a business_closed visitor into an open day.
    expect(deriveShopOpenState([...MOCK_VISIT_PLAYBACK])).toBe('open');
  });
});

describe('bills-due turns (BU6 AC 7)', () => {
  it('the bills-due turns are exactly 30, 60 and 90', () => {
    expect([...BILLS_DUE_TURNS]).toEqual([30, 60, 90]);
  });

  it('turns 30, 60 and 90 carry the bills-due moment', () => {
    expect(isBillsDueTurn(30)).toBe(true);
    expect(isBillsDueTurn(60)).toBe(true);
    expect(isBillsDueTurn(90)).toBe(true);
  });

  it('no other turn does — not 29, 31, 91, and not a recurrence at 120', () => {
    expect(isBillsDueTurn(29)).toBe(false);
    expect(isBillsDueTurn(31)).toBe(false);
    expect(isBillsDueTurn(91)).toBe(false);
    expect(isBillsDueTurn(120)).toBe(false);
    expect(isBillsDueTurn(1)).toBe(false);
  });

  it('an absent turn number is never a bills-due turn', () => {
    expect(isBillsDueTurn(undefined)).toBe(false);
  });
});

describe('turnNumber validation and fallback (BU6 AC 10)', () => {
  it('a valid turnNumber is accepted', () => {
    const input: PlaybackInput = {
      turnId: MOCK_TURN_ID,
      turnNumber: MOCK_TURN_NUMBER,
      visitPlayback: [...MOCK_VISIT_PLAYBACK],
    };
    expect(buildPlaybackPlan(input).turnNumber).toBe(MOCK_TURN_NUMBER);
  });

  it('zero, negative, fractional and non-finite turnNumbers are rejected', () => {
    for (const turnNumber of [0, -3, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const input: PlaybackInput = { turnId: 'x', turnNumber, visitPlayback: [visitor(0, 'bought')] };
      expect(() => buildPlaybackPlan(input), `turnNumber ${turnNumber}`).toThrow(PlaybackValidationError);
    }
  });

  it('the input stays optional: a day without a turnNumber still plays', () => {
    const plan = buildPlaybackPlan({ turnId: MOCK_TURN_ID, visitPlayback: [...MOCK_CLOSED_VISIT_PLAYBACK] });
    expect(plan.turnNumber).toBeNull();
    expect(plan.billsDue).toBe(false);
  });

  it('an empty visitPlayback is still rejected even with a valid turnNumber', () => {
    const input: PlaybackInput = { turnId: 'x', turnNumber: 30, visitPlayback: [] };
    expect(() => buildPlaybackPlan(input)).toThrow(PlaybackValidationError);
  });
});

describe('shop state on the playback plan (BU6 AC 7)', () => {
  it('the default mock day is open and not bills-due', () => {
    const plan = buildPlaybackPlan({
      turnId: MOCK_TURN_ID,
      turnNumber: MOCK_TURN_NUMBER,
      visitPlayback: [...MOCK_VISIT_PLAYBACK],
    });
    expect(plan.shopState).toBe('open');
    expect(plan.billsDue).toBe(false);
  });

  it('the closed mock day plays back closed', () => {
    const plan = buildPlaybackPlan({ turnId: MOCK_TURN_ID, visitPlayback: [...MOCK_CLOSED_VISIT_PLAYBACK] });
    expect(plan.shopState).toBe('closed');
  });

  it('a day on turn 30 carries the bills-due moment', () => {
    const plan = buildPlaybackPlan({
      turnId: MOCK_TURN_ID,
      turnNumber: MOCK_BILLS_DUE_TURN_NUMBER,
      visitPlayback: [...MOCK_VISIT_PLAYBACK],
    });
    expect(plan.billsDue).toBe(true);
    expect(plan.shopState).toBe('open');
  });
});

describe('shop-state determinism (BU6 AC 9)', () => {
  it('the same input twice produces an identical plan, shop state included', () => {
    const input: PlaybackInput = {
      turnId: MOCK_TURN_ID,
      turnNumber: MOCK_BILLS_DUE_TURN_NUMBER,
      visitPlayback: [...MOCK_VISIT_PLAYBACK],
    };
    expect(JSON.stringify(buildPlaybackPlan({ ...input }))).toBe(JSON.stringify(buildPlaybackPlan({ ...input })));
  });

  it('derivation never depends on call order or list order', () => {
    const shuffled = [...MOCK_VISIT_PLAYBACK].reverse();
    expect(deriveShopOpenState(shuffled)).toBe(deriveShopOpenState([...MOCK_VISIT_PLAYBACK]));
    expect(deriveShopOpenState([...MOCK_CLOSED_VISIT_PLAYBACK].reverse())).toBe('closed');
  });
});
