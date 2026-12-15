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
  type VisitorPlan,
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

describe('line timeline walk (BU6 AC 3/5: advances over the whole day)', () => {
  /** Current visible slot for a plan, mirroring the visual runner's rule. */
  function slotAt(v: VisitorPlan, time: number): number {
    let slot = v.lineSlot ?? 0;
    for (const advance of v.advances) {
      if (advance.at <= time) slot = advance.slot;
    }
    return slot;
  }

  /**
   * Walks every instant where occupancy can change (plus interval midpoints)
   * and asserts no slot drops below 0 and no two in-line visitors share a
   * slot at the same moment. A visitor occupies their slot from queuedAt
   * until lineFreeDelay after their decision, matching the plan's slot model.
   */
  function walkTimeline(items: VisitPlaybackItem[], turnId: string): void {
    const plan = planOf(items, turnId);
    const freeAt = (v: VisitorPlan) => (v.decidesAt ?? Infinity) + PLAYBACK_TIMING.lineFreeDelay;

    const instants = new Set<number>([0, plan.totalDuration + 1]);
    for (const v of plan.visitors) {
      if (v.queuedAt !== null) instants.add(v.queuedAt);
      if (v.decidesAt !== null) instants.add(freeAt(v));
      for (const advance of v.advances) instants.add(advance.at);
    }
    const times = [...instants].sort((a, b) => a - b);
    const count = times.length;
    for (let i = 1; i < count; i += 1) times.push((times[i - 1] + times[i]) / 2);
    times.sort((a, b) => a - b);

    for (const time of times) {
      const occupants = new Map<number, number>(); // slot -> visitorIndex
      for (const v of plan.visitors) {
        if (v.lineSlot === null || v.queuedAt === null) continue;
        if (time < v.queuedAt || time >= freeAt(v)) continue;
        const slot = slotAt(v, time);
        expect(slot, `visitor ${v.visitorIndex} slot at t=${time}`).toBeGreaterThanOrEqual(0);
        expect(occupants.has(slot), `visitor ${v.visitorIndex} shares slot ${slot} at t=${time}`).toBe(false);
        occupants.set(slot, v.visitorIndex);
      }
    }

    // Advances happen only after the visitor queued, in time order, and a
    // fully served in-line visitor ends in slot 0.
    for (const v of plan.visitors) {
      for (let i = 1; i < v.advances.length; i += 1) {
        expect(v.advances[i].at).toBeGreaterThan(v.advances[i - 1].at);
      }
      if (v.queuedAt !== null) {
        for (const advance of v.advances) {
          expect(advance.at).toBeGreaterThanOrEqual(v.queuedAt);
        }
      }
      if (v.lineSlot !== null && v.advances.length > 0) {
        expect(v.advances[v.advances.length - 1].slot).toBe(0);
      }
    }
  }

  it('the mock day never double-books a slot or walks anyone past the counter', () => {
    walkTimeline([...MOCK_VISIT_PLAYBACK], MOCK_TURN_ID);
  });

  it('a crowded 8-visitor day behaves the same', () => {
    walkTimeline(Array.from({ length: 8 }, (_, i) => visitor(i, 'bought')), 'crowded-walk');
  });

  it('a mixed-reason day behaves the same', () => {
    const reasons = ['bought', 'price_rejected', 'out_of_stock', 'service_capacity_full', 'over_budget'] as const;
    walkTimeline(
      Array.from({ length: 10 }, (_, i) => visitor(i, reasons[i % reasons.length])),
      'mixed-walk',
    );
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

  it('rejects items the A.22 contract rejects: extra keys (agent IDs) and fractional units', () => {
    // The contract is .strict(): any extra key — an agent ID, epsilon, anything — fails.
    expect(() =>
      planOf([{ visitorIndex: 0, archetype: 'bargain_hunter', reasonCode: 'bought', units: 1, agentId: 'a-1' } as VisitPlaybackItem]),
    ).toThrow(PlaybackValidationError);
    expect(() => planOf([{ visitorIndex: 0, archetype: 'bargain_hunter', reasonCode: 'bought', units: 0.5 }]))
      .toThrow(PlaybackValidationError);
  });

  it('missing turnId is rejected', () => {
    expect(() => buildPlaybackPlan({ turnId: '', visitPlayback: [visitor(0, 'bought')] }))
      .toThrow(PlaybackValidationError);
  });
});
