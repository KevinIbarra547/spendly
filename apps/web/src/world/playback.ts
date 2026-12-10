/**
 * Day-playback state machine (SPEC.md BU6, acceptance criteria 1-5 and 9).
 *
 * Pure, DOM-free and three.js-free: it turns one engine turn result's
 * `visitPlayback` list into a deterministic timeline of what the 3D world
 * shows. It never decides who buys, prices, stock or money — the engine's
 * `reasonCode` is the only truth (apps/web/src/world/AGENTS.md). Ethan's real
 * `AdvanceTurnResponse` will replace the mock input without renames, because
 * the types below mirror Appendix A.22 exactly.
 */

/** Mirror of A.22 `ConsumerReasonCode` (replace with @spendly/contracts when Ethan publishes it). */
export type ConsumerReasonCode =
  | 'bought'
  | 'price_rejected'
  | 'over_budget'
  | 'out_of_stock'
  | 'service_capacity_full'
  | 'business_closed';

/** Mirror of A.22 `CustomerArchetype`. */
export type CustomerArchetype = 'bargain_hunter' | 'loyal_regular' | 'premium_buyer';

/** Mirror of A.22 `VisitPlaybackItem` — anonymous: no agent IDs, epsilon or relationship values. */
export interface VisitPlaybackItem {
  visitorIndex: number;
  archetype: CustomerArchetype;
  reasonCode: ConsumerReasonCode;
  units: number;
}

/** What the playback machine consumes: one completed turn (mock today, engine later). */
export interface PlaybackInput {
  turnId: string;
  visitPlayback: VisitPlaybackItem[];
}

/**
 * Timeline constants, in seconds at 1x (BU6 AC 2: total playback at most
 * 20 seconds at 1x). All schedule math uses these — no wall-clock reads.
 */
export const PLAYBACK_TIMING = {
  /** Seconds between visitor spawns at 1x. */
  arrivalStagger: 0.55,
  /** Spawn point to the back of the visible line. */
  walkToLine: 1.4,
  /** One shopper decision every 1.3s: the shop serves one visitor at a time. */
  decisionBeat: 1.3,
  /** Time of the first decision (visitors need time to walk up). */
  firstDecisionAt: 2.2,
  /** Line slots occupied for this long after a decision, while the visitor steps away. */
  lineFreeDelay: 0.5,
  /** Extra beat a `service_capacity_full` visitor waits before leaving (BU6 AC 4). */
  serviceWaitExtra: 1.3,
  /** Reaction beat before a rejecting visitor turns to leave. */
  reactionTime: 0.5,
  /** Exit walk from the line back to the street edge. */
  exitWalk: 1.6,
  /** `business_closed` walks straight past the shop: a longer, unbroken walk. */
  closedWalk: 3.2,
} as const;

/** BU6 AC 5: at most 4 visible customers in line; extra customers wait off to the side. */
export const MAX_VISIBLE_IN_LINE = 4;

/** Raised for missing or malformed playback data — callers show the Real-life fallback (BU6 AC 10). */
export class PlaybackValidationError extends Error {}

/** Seeded visual variety for one visitor (BU6 AC 9: seeded only from turnId + visitorIndex). */
export interface VisitorVariety {
  /** Sideways jitter of the spawn point, metres. */
  spawnOffsetX: number;
  /** Depth jitter of the spawn point, metres. */
  spawnOffsetZ: number;
  /** Small facing offset at spawn, radians. */
  facingJitter: number;
}

/** One visitor's deterministic journey through the day. Times are seconds at 1x. */
export interface VisitorPlan {
  visitorIndex: number;
  archetype: CustomerArchetype;
  reasonCode: ConsumerReasonCode;
  units: number;
  /** Spawn moment. */
  arrivesAt: number;
  /**
   * Visible line slot 0-3 the visitor walks to, or null when the line is
   * full and they wait off to the side (BU6 AC 5).
   */
  lineSlot: number | null;
  /** Moment the visitor reaches their queue position (visible line or offside). */
  queuedAt: number | null;
  /** Moments the visitor steps one slot closer as people ahead are served. */
  advances: Array<{ at: number; slot: number }>;
  /** Decision moment; null for `business_closed` (walks past, no stop). */
  decidesAt: number | null;
  /** Moment the visitor turns to leave. */
  exitsAt: number;
  /** Moment the visitor is gone and the slot fully free. */
  doneAt: number;
  variety: VisitorVariety;
}

/** The complete deterministic playback of one day. */
export interface PlaybackPlan {
  turnId: string;
  visitors: VisitorPlan[];
  /** Total duration in seconds at 1x — always at most 20 (BU6 AC 2). */
  totalDuration: number;
}

/** Deterministic string hash (FNV-1a) for the variety seed. */
function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Deterministic PRNG (mulberry32): same seed, same sequence, every run. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeded visual variety: turnId + visitorIndex only, never the clock (BU6 AC 9). */
export function makeVisitorVariety(turnId: string, visitorIndex: number): VisitorVariety {
  const random = mulberry32(hashString(turnId) ^ Math.imul(visitorIndex + 1, 0x9e3779b1));
  return {
    spawnOffsetX: (random() - 0.5) * 0.6,
    spawnOffsetZ: (random() - 0.5) * 0.5,
    facingJitter: (random() - 0.5) * 0.3,
  };
}

const ARCHETYPES: ReadonlySet<string> = new Set(['bargain_hunter', 'loyal_regular', 'premium_buyer']);
const REASON_CODES: ReadonlySet<string> = new Set([
  'bought',
  'price_rejected',
  'over_budget',
  'out_of_stock',
  'service_capacity_full',
  'business_closed',
]);

/**
 * Validates the playback input shape (mirrors of the A.22 types). Anything
 * malformed throws `PlaybackValidationError` so the caller can show the
 * Real-life summary fallback instead of a broken day (BU6 AC 10).
 */
export function validatePlaybackInput(input: PlaybackInput): VisitPlaybackItem[] {
  if (typeof input.turnId !== 'string' || input.turnId.length === 0) {
    throw new PlaybackValidationError('Playback input has no turnId');
  }
  if (!Array.isArray(input.visitPlayback) || input.visitPlayback.length === 0) {
    throw new PlaybackValidationError('Playback input has an empty visitPlayback list');
  }
  const seen = new Set<number>();
  for (const item of input.visitPlayback) {
    if (
      item === null || typeof item !== 'object' ||
      !Number.isInteger(item.visitorIndex) || item.visitorIndex < 0 ||
      !ARCHETYPES.has(item.archetype) ||
      !REASON_CODES.has(item.reasonCode) ||
      !Number.isInteger(item.units) || item.units < 0
    ) {
      throw new PlaybackValidationError(`Malformed visitPlayback item: ${JSON.stringify(item)}`);
    }
    if (seen.has(item.visitorIndex)) {
      throw new PlaybackValidationError(`Duplicate visitorIndex ${item.visitorIndex}`);
    }
    seen.add(item.visitorIndex);
  }
  // Visits play in visitorIndex order (BU6 AC 2), whatever order they arrived in.
  return [...input.visitPlayback].sort((a, b) => a.visitorIndex - b.visitorIndex);
}

/**
 * Builds the deterministic day timeline. Same input, same plan — verified by
 * the playback-determinism test (BU6 Tests: playback-determinism).
 */
export function buildPlaybackPlan(input: PlaybackInput): PlaybackPlan {
  const items = validatePlaybackInput(input);
  const t = PLAYBACK_TIMING;
  const plans: VisitorPlan[] = [];
  let decisionsSoFar = 0;

  for (const item of items) {
    const arrivesAt = item.visitorIndex * t.arrivalStagger;
    const variety = makeVisitorVariety(input.turnId, item.visitorIndex);

    if (item.reasonCode === 'business_closed') {
      // BU6 AC 4: business_closed walks past — no queue, no decision.
      const exitsAt = arrivesAt + t.closedWalk;
      plans.push({
        ...item,
        arrivesAt,
        lineSlot: null,
        queuedAt: null,
        advances: [],
        decidesAt: null,
        exitsAt,
        doneAt: exitsAt,
        variety,
      });
      continue;
    }

    const queuedAt = arrivesAt + t.walkToLine;
    // Everyone ahead who still holds a visible slot at this moment (their
    // decision has happened — decisions run in visitorIndex order — but their
    // slot is not free yet). This list is fully known: earlier visitors were
    // planned first.
    const visibleAhead = plans.filter(
      (p) => p.lineSlot !== null && (p.decidesAt ?? Infinity) + t.lineFreeDelay > queuedAt,
    );
    const lineSlot: number | null = visibleAhead.length < MAX_VISIBLE_IN_LINE
      ? visibleAhead.length
      : null; // line full: wait off to the side (BU6 AC 5)

    const slotTime = t.firstDecisionAt + decisionsSoFar * t.decisionBeat;
    const decidesAt = Math.max(slotTime, queuedAt + 0.1);
    decisionsSoFar += 1;

    plans.push({
      ...item,
      arrivesAt,
      lineSlot,
      queuedAt,
      advances: [],
      decidesAt,
      exitsAt: Number.NaN,
      doneAt: Number.NaN,
      variety,
    });
  }

  // Second pass: exits and slot advances. A visitor steps one slot closer
  // each time the visitor ahead of them frees their slot.
  for (let i = 0; i < plans.length; i += 1) {
    const plan = plans[i];
    if (plan.decidesAt === null) continue; // business_closed exits already set

    const reaction = plan.reasonCode === 'service_capacity_full'
      ? t.serviceWaitExtra + t.reactionTime
      : t.reactionTime;
    plan.exitsAt = plan.decidesAt + reaction;
    plan.doneAt = plan.exitsAt + t.exitWalk;

    if (plan.lineSlot !== null && plan.lineSlot > 0) {
      // Only the visitors still holding a visible slot when this one queued
      // (same filter as `visibleAhead` in the first pass) can step ahead:
      // anyone who left before this visitor queued already had their slot
      // counted when `lineSlot` was assigned. They free their slots in
      // decision order, so the advances are emitted in time order.
      const ahead = plans
        .slice(0, i)
        .filter(
          (p) => p.lineSlot !== null && (p.decidesAt ?? Infinity) + t.lineFreeDelay > (plan.queuedAt ?? 0),
        )
        .sort((a, b) => (a.decidesAt ?? 0) - (b.decidesAt ?? 0));
      let slot = plan.lineSlot as number;
      for (const person of ahead) {
        slot = Math.max(0, slot - 1);
        plan.advances.push({ at: (person.decidesAt ?? 0) + t.lineFreeDelay, slot });
      }
    }
  }

  const totalDuration = plans.reduce((max, plan) => Math.max(max, plan.doneAt), 0);
  return { turnId: input.turnId, visitors: plans, totalDuration };
}
