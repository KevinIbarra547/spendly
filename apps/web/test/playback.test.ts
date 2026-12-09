// Unit tests for the BU6 day-playback state machine (SPEC.md BU6 Tests row:
// state-machine unit tests + playback-determinism test).
// MOCK DATA: the visitPlayback items below are made-up test values that only
// exercise the machine. They are not game results.
import { describe, expect, it } from 'vitest';

import {
  MAX_VISIBLE_IN_LINE,
  PLAYBACK_TIMING,
  PlaybackValidationError,
  buildPlaybackPlan,
  makeVisitorVariety,
  type PlaybackInput,
  type VisitPlaybackItem,
} from '../src/world/playback';
import { MOCK_TURN_ID, MOCK_VISIT_PLAYBACK } from '../src/world/mock-playback';

function visitor(visitorIndex: number, reasonCode: VisitPlaybackItem['reasonCode']): VisitPlaybackItem {
  return { visitorIndex, archetype: 'bargain_hunter', reasonCode, units: reasonCode === 'bought' ? 1 : 0 };
}

function planOf(items: VisitPlaybackItem[], turnId = 'test-turn'): ReturnType<typeof buildPlaybackPlan> {
  return buildPlaybackPlan({ turnId, visitPlayback: items });
}

describe('visitor ordering (BU6 AC 2-3)', () => {
  it('plays visits in visitorIndex order regardless of input order', () => {
    const plan = planOf([visitor(2, 'bought'), visitor(0, 'bought'), visitor(1, 'price_rejected')]);
    expect(plan.visitors.map((v) => v.visitorIndex)).toEqual([0, 1, 2]);
    // Decisions happen one beat apart, in order.
    const decided = plan.visitors.filter((v) => v.decidesAt !== null);
    for (let i = 1; i < decided.length; i += 1) {
      expect(decided[i].decidesAt! - decided[i - 1].decidesAt!).toBeCloseTo(PLAYBACK_TIMING.decisionBeat, 5);
    }
  });

  it('spawns visitors staggered by visitorIndex', () => {
    const plan = planOf([visitor(0, 'bought'), visitor(1, 'bought'), visitor(2, 'bought')]);
    expect(plan.visitors[1].arrivesAt - plan.visitors[0].arrivesAt).toBeCloseTo(PLAYBACK_TIMING.arrivalStagger, 5);
    expect(plan.visitors[2].arrivesAt - plan.visitors[1].arrivesAt).toBeCloseTo(PLAYBACK_TIMING.arrivalStagger, 5);
  });
});

describe('line rules (BU6 AC 5)', () => {
  it('never assigns more than 4 visible line slots', () => {
    // 8 visitors arriving fast: the line must cap and spill offside.
    const items = Array.from({ length: 8 }, (_, i) => visitor(i, 'bought'));
    const plan = planOf(items, 'crowded-turn');
    const slots = plan.visitors
      .map((v) => v.lineSlot)
      .filter((slot): slot is number => slot !== null);
    expect(Math.max(...slots)).toBeLessThan(MAX_VISIBLE_IN_LINE);
    expect(plan.visitors.some((v) => v.lineSlot === null)).toBe(true);
  });

  it('gives the mock day a full but capped line (no offside needed)', () => {
    const plan = planOf([...MOCK_VISIT_PLAYBACK], MOCK_TURN_ID);
    const slots = plan.visitors
      .map((v) => v.lineSlot)
      .filter((slot): slot is number => slot !== null);
    expect(Math.max(...slots)).toBeLessThan(MAX_VISIBLE_IN_LINE);
  });
});

describe('reason-code journeys (BU6 AC 4)', () => {
  it('bought: queues, decides, and exits after the reaction beat', () => {
    const [only] = planOf([visitor(0, 'bought')]).visitors;
    expect(only.lineSlot).toBe(0);
    expect(only.decidesAt).not.toBeNull();
    expect(only.exitsAt).toBeCloseTo(only.decidesAt! + PLAYBACK_TIMING.reactionTime, 5);
    expect(only.doneAt).toBeCloseTo(only.exitsAt + PLAYBACK_TIMING.exitWalk, 5);
  });

  it('price_rejected and over_budget: shake head (reaction beat) then leave', () => {
    for (const reason of ['price_rejected', 'over_budget'] as const) {
      const [only] = planOf([visitor(0, reason)]).visitors;
      expect(only.decidesAt).not.toBeNull();
      expect(only.exitsAt).toBeCloseTo(only.decidesAt! + PLAYBACK_TIMING.reactionTime, 5);
    }
  });

  it('out_of_stock: decides like a rejection (sign shown by the visual runner)', () => {
    const [only] = planOf([visitor(0, 'out_of_stock')]).visitors;
    expect(only.decidesAt).not.toBeNull();
    expect(only.exitsAt).toBeCloseTo(only.decidesAt! + PLAYBACK_TIMING.reactionTime, 5);
  });

  it('service_capacity_full: waits the extra beat, then leaves', () => {
    const [only] = planOf([visitor(0, 'service_capacity_full')]).visitors;
    expect(only.decidesAt).not.toBeNull();
    expect(only.exitsAt).toBeCloseTo(
      only.decidesAt! + PLAYBACK_TIMING.serviceWaitExtra + PLAYBACK_TIMING.reactionTime,
      5,
    );
  });

  it('business_closed: walks past with no queue and no decision', () => {
    const [only] = planOf([visitor(0, 'business_closed')]).visitors;
    expect(only.queuedAt).toBeNull();
    expect(only.lineSlot).toBeNull();
    expect(only.decidesAt).toBeNull();
    expect(only.exitsAt).toBeCloseTo(only.arrivesAt + PLAYBACK_TIMING.closedWalk, 5);
  });
});

describe('playback determinism (BU6 AC 9)', () => {
  it('same input twice produces an identical plan', () => {
    const items = [...MOCK_VISIT_PLAYBACK];
    const first = planOf(items, MOCK_TURN_ID);
    const second = planOf(items, MOCK_TURN_ID);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });

  it('visual variety is seeded only from turnId + visitorIndex', () => {
    expect(makeVisitorVariety('seed-check', 3)).toEqual(makeVisitorVariety('seed-check', 3));
    expect(makeVisitorVariety('seed-check', 3)).not.toEqual(makeVisitorVariety('other-turn', 3));
    expect(makeVisitorVariety('seed-check', 3)).not.toEqual(makeVisitorVariety('seed-check', 4));
  });

  it('a different turnId changes the plan (variety), but not the schedule', () => {
    const items = [...MOCK_VISIT_PLAYBACK];
    const a = planOf(items, 'turn-a');
    const b = planOf(items, 'turn-b');
    // Same timing…
    expect(a.totalDuration).toBe(b.totalDuration);
    expect(a.visitors.map((v) => v.decidesAt)).toEqual(b.visitors.map((v) => v.decidesAt));
    // …different seeded variety.
    expect(a.visitors[0].variety).not.toEqual(b.visitors[0].variety);
  });
});

describe('playback duration and fallback (BU6 AC 2 and AC 10)', () => {
  it('the mock day plays in at most 20 seconds at 1x', () => {
    const plan = planOf([...MOCK_VISIT_PLAYBACK], MOCK_TURN_ID);
    expect(plan.totalDuration).toBeLessThanOrEqual(20);
  });

  it('empty visitPlayback is rejected', () => {
    const input: PlaybackInput = { turnId: 'x', visitPlayback: [] };
    expect(() => buildPlaybackPlan(input)).toThrow(PlaybackValidationError);
  });

  it('malformed items are rejected: bad reasonCode, bad archetype, duplicate index', () => {
    expect(() => planOf([visitor(0, 'bought'), visitor(0, 'bought')])).toThrow(PlaybackValidationError);
    expect(() => planOf([{ visitorIndex: 0, archetype: 'wizard' as never, reasonCode: 'bought', units: 1 }]))
      .toThrow(PlaybackValidationError);
    expect(() => planOf([{ visitorIndex: 0.5, archetype: 'bargain_hunter', reasonCode: 'bought', units: 1 }]))
      .toThrow(PlaybackValidationError);
    expect(() => planOf([{ visitorIndex: 0, archetype: 'bargain_hunter', reasonCode: 'aliens' as never, units: 1 }]))
      .toThrow(PlaybackValidationError);
  });

  it('missing turnId is rejected', () => {
    expect(() => buildPlaybackPlan({ turnId: '', visitPlayback: [visitor(0, 'bought')] }))
      .toThrow(PlaybackValidationError);
  });
});
