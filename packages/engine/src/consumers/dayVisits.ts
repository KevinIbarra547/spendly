// F12 / F25–F27 / A.26 §3.2–3.5: one simulated day of shopper visits for a player's businesses.
// Pure and in memory: no ledger posting, tax, fees, database writes or API route (task #85).
// Draw order, key fields and candidate selection follow A.14.1 and mirror
// tests/fixtures/consumer_agents_reference.py so the engine reproduces A.26 §11.2.
import { rng01, selectIndex, visitorRngKey, type ConsumerRngPurpose } from "../rng/index.js";
import type { ShopperArchetype } from "./archetype.js";
import { nextEpsilon, nextRelationship, type VisitReasonCode } from "./learning.js";
import { INITIAL_RELATIONSHIP, type ShopperAgent } from "./pool.js";
import { purchaseProbability, ShopperConfigurationError, type PurchaseProbability } from "./probability.js";

/** How a business limits fulfilled purchases this day (F12). */
export type DayCapacity =
  | { kind: "inventory"; unitsAvailable: number }
  | { kind: "service"; jobsRemaining: number };

export interface DayVisitBusinessInput {
  /** Business UUID. Businesses are processed in ascending UUID order. */
  businessId: string;
  /** Closed businesses receive no visitors (F12) and only an audit `business_closed` reason. */
  open: boolean;
  /** Player selling price p, integer cents. */
  priceCents: number;
  /** p_max per archetype (archetype maximum × business price scale), integer cents. */
  pMaxCents: Readonly<Record<ShopperArchetype, number>>;
  /** Catalog `visitors_per_day` for this business (A.2). Supplied by the caller. */
  visitorsPerDay: number;
  capacity: DayCapacity;
  /** Relationship score R per agent index for this business. Missing agents start at 0.50 (A.26 §3.4). */
  relationships: ReadonlyMap<number, number>;
}

export interface DayVisitInput {
  simulationVersion: string;
  accountId: string;
  turnNumber: number;
  /** The player's persistent shopper pool (F25). */
  agents: readonly ShopperAgent[];
  businesses: readonly DayVisitBusinessInput[];
}

/** Full per-visitor outcome. Contains agent data, so it is for the engine/audit only, never player output. */
export interface VisitOutcome {
  visitorIndex: number;
  agentIndex: number;
  archetype: ShopperArchetype;
  probability: PurchaseProbability;
  purchaseIntent: boolean;
  reasonCode: VisitReasonCode;
  units: number;
  epsilonBefore: number;
  epsilonAfter: number;
  relationshipBefore: number;
  relationshipAfter: number;
}

/** A.22 `VisitPlaybackItem` shape: exactly these four anonymous fields. */
export interface VisitPlaybackEntry {
  visitorIndex: number;
  archetype: ShopperArchetype;
  reasonCode: VisitReasonCode;
  units: number;
}

/** A.22 `ConsumerSummary` shape. `outcomesByReason` only has keys for reasons that occurred. */
export interface DayConsumerSummary {
  assignedVisitors: number;
  purchaseIntents: number;
  fulfilledPurchases: number;
  outcomesByReason: Partial<Record<VisitReasonCode, number>>;
}

export interface DayVisitBusinessResult {
  businessId: string;
  visitors: number;
  unitsSoldOrJobs: number;
  consumerSummary: DayConsumerSummary;
  visitPlayback: VisitPlaybackEntry[];
  /** Engine/audit detail per visitor, same order as `visitPlayback`. Never send to the player. */
  outcomes: VisitOutcome[];
  /** `business_closed` for a closed business (audit only, A.26 §3.5); otherwise null. */
  auditReasonCode: "business_closed" | null;
  /** Updated relationship scores for this business (a new map; the input is not changed). */
  relationships: Map<number, number>;
}

export interface DayVisitResult {
  /** Results in processing order (business UUID ascending). */
  businesses: DayVisitBusinessResult[];
  /** Updated shopper pool (new objects; the input is not changed). */
  agents: ShopperAgent[];
}

/** 40/40/20 archetype draw for one visitor opportunity (F12 `customer-type`). */
function archetypeFromDraw(u: number): ShopperArchetype {
  if (u < 0.4) return "bargain_hunter";
  if (u < 0.8) return "loyal_regular";
  return "premium_buyer";
}

function assertCount(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, got ${value}`);
  }
}

function capacityLimit(capacity: DayCapacity): number {
  const limit = capacity.kind === "inventory" ? capacity.unitsAvailable : capacity.jobsRemaining;
  assertCount(capacity.kind === "inventory" ? "unitsAvailable" : "jobsRemaining", limit);
  return limit;
}

function emptySummary(): DayConsumerSummary {
  return { assignedVisitors: 0, purchaseIntents: 0, fulfilledPurchases: 0, outcomesByReason: {} };
}

/** Run one day of visits for every business of one player (F12, F25–F27, A.26 §3.2–3.5). */
export function runDayVisits(input: DayVisitInput): DayVisitResult {
  const { simulationVersion, accountId, turnNumber } = input;
  assertCount("turnNumber", turnNumber);

  const agents = input.agents.map((a) => ({ ...a }));
  agents.forEach((a, i) => {
    if (a.agentIndex !== i) throw new ShopperConfigurationError(`agent at position ${i} has agentIndex ${a.agentIndex}`);
  });

  const ids = new Set<string>();
  for (const b of input.businesses) {
    if (ids.has(b.businessId)) throw new RangeError(`duplicate businessId ${b.businessId}`);
    ids.add(b.businessId);
  }

  const ordered = [...input.businesses].sort((a, b) =>
    a.businessId < b.businessId ? -1 : a.businessId > b.businessId ? 1 : 0,
  );

  // Agents already used today, across all of this player's businesses (A.26 §3.2).
  const used = new Set<number>();
  const results: DayVisitBusinessResult[] = [];

  for (const business of ordered) {
    const relationships = new Map(business.relationships);
    if (!business.open) {
      results.push({
        businessId: business.businessId,
        visitors: 0,
        unitsSoldOrJobs: 0,
        consumerSummary: emptySummary(),
        visitPlayback: [],
        outcomes: [],
        auditReasonCode: "business_closed",
        relationships,
      });
      continue;
    }

    assertCount("visitorsPerDay", business.visitorsPerDay);
    let remaining = capacityLimit(business.capacity);
    const draw = (visitorIndex: number, purpose: ConsumerRngPurpose): number =>
      rng01(
        visitorRngKey({
          simulationVersion,
          accountId,
          businessId: business.businessId,
          turnNumber,
          visitorIndex,
          purpose,
        }),
      );

    // Step 1 (F12): archetype, agent and purchase draw for every visitor, in visitor-index order.
    const intents = [];
    for (let visitorIndex = 0; visitorIndex < business.visitorsPerDay; visitorIndex++) {
      const archetype = archetypeFromDraw(draw(visitorIndex, "customer-type"));
      const candidates = agents.filter((a) => a.archetype === archetype && !used.has(a.agentIndex));
      if (candidates.length === 0) {
        throw new ShopperConfigurationError(`no unused ${archetype} shopper left on turn ${turnNumber}`);
      }
      const agent = candidates[selectIndex(draw(visitorIndex, "consumer-agent-assignment"), candidates.length)];
      used.add(agent.agentIndex);
      const relationship = relationships.get(agent.agentIndex) ?? INITIAL_RELATIONSHIP;
      const probability = purchaseProbability({
        priceCents: business.priceCents,
        pMaxCents: business.pMaxCents[archetype],
        archetype,
        epsilon: agent.epsilon,
        relationship,
      });
      const purchaseIntent = draw(visitorIndex, "consumer-purchase") < probability.pBuy;
      intents.push({ visitorIndex, agent, archetype, relationship, probability, purchaseIntent });
    }

    // Step 2: fulfil intents in visitor order up to stock/capacity, then F27 learning.
    const outcomes: VisitOutcome[] = [];
    for (const v of intents) {
      let reasonCode: VisitReasonCode;
      if (v.purchaseIntent) {
        if (remaining > 0) {
          remaining -= 1;
          reasonCode = "bought";
        } else {
          reasonCode = business.capacity.kind === "inventory" ? "out_of_stock" : "service_capacity_full";
        }
      } else {
        reasonCode = v.probability.pSource === 0 ? "over_budget" : "price_rejected";
      }
      const epsilonBefore = v.agent.epsilon;
      const epsilonAfter = nextEpsilon(epsilonBefore, reasonCode, v.probability);
      const relationshipAfter = nextRelationship(v.relationship, reasonCode);
      v.agent.epsilon = epsilonAfter;
      // A visit creates or updates this agent's memory for the business (first encounter starts at 0.50).
      relationships.set(v.agent.agentIndex, relationshipAfter);
      outcomes.push({
        visitorIndex: v.visitorIndex,
        agentIndex: v.agent.agentIndex,
        archetype: v.archetype,
        probability: v.probability,
        purchaseIntent: v.purchaseIntent,
        reasonCode,
        units: reasonCode === "bought" ? 1 : 0,
        epsilonBefore,
        epsilonAfter,
        relationshipBefore: v.relationship,
        relationshipAfter,
      });
    }

    const summary = emptySummary();
    summary.assignedVisitors = outcomes.length;
    for (const o of outcomes) {
      if (o.purchaseIntent) summary.purchaseIntents += 1;
      if (o.reasonCode === "bought") summary.fulfilledPurchases += 1;
      summary.outcomesByReason[o.reasonCode] = (summary.outcomesByReason[o.reasonCode] ?? 0) + 1;
    }

    results.push({
      businessId: business.businessId,
      visitors: outcomes.length,
      unitsSoldOrJobs: summary.fulfilledPurchases,
      consumerSummary: summary,
      visitPlayback: outcomes.map(({ visitorIndex, archetype, reasonCode, units }) => ({
        visitorIndex,
        archetype,
        reasonCode,
        units,
      })),
      outcomes,
      auditReasonCode: null,
      relationships,
    });
  }

  return { businesses: results, agents };
}
