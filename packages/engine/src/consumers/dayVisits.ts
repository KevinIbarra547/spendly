// F12 / F25–F27, A.26 §3.2–3.5, A.14.1: run every consumer-agent visit for one simulated business day.
// Pure and in memory. No ledger postings, tax, fees, database writes or API code: callers do those.
// Processing order and draws mirror tests/fixtures/consumer_agents_reference.py so results match A.26 §11.2.
import type { ShopperArchetype } from "./archetype.js";
import { INITIAL_RELATIONSHIP, SHOPPER_POOL_SIZE, archetypeForAgentIndex, type ShopperAgent } from "./pool.js";
import { ShopperConfigurationError, purchaseProbability } from "./probability.js";
import { nextEpsilon, nextRelationship, type VisitReasonCode } from "./learning.js";
import { maxPriceCents, type BusinessTemplate } from "../catalog/catalog.js";
import { rng01, selectIndex } from "../rng/rng01.js";
import { visitorRngKey, type ConsumerRngPurpose } from "../rng/keys.js";

/** Catalog fields the visit loop needs. */
export type DayBusinessTemplate = Pick<BusinessTemplate, "priceScaleTenths" | "visitorsPerDay" | "jobsPerDayCap" | "packUnits">;

export interface DayBusinessInput {
  /** Canonical lowercase hyphenated UUID; businesses are processed in ascending order of this value. */
  businessId: string;
  template: DayBusinessTemplate;
  /** Player selling price, integer cents. */
  priceCents: number;
  /** Units on hand at the start of the day for a goods business; null for a service business. */
  inventoryUnits: number | null;
  /** A business closed before turn processing gets zero visitors (F12). */
  open: boolean;
}

export interface DayVisitsInput {
  simulationVersion: string;
  accountId: string;
  turnNumber: number;
  /** The player's 100-shopper pool, in agent-index order (index i at position i). */
  agents: readonly ShopperAgent[];
  /** Relationship score per shopper/business pair (see relationshipKey). A missing pair starts at 0.50. */
  relationships: ReadonlyMap<string, number>;
  businesses: readonly DayBusinessInput[];
}

/** Anonymous per-visitor item for the player (A.22 `VisitPlaybackItem`). */
export interface DayVisitPlaybackItem {
  visitorIndex: number;
  archetype: ShopperArchetype;
  reasonCode: VisitReasonCode;
  units: number;
}

/** A.22 `ConsumerSummary`: only reason codes that occurred get a key. */
export interface DayConsumerSummary {
  assignedVisitors: number;
  purchaseIntents: number;
  fulfilledPurchases: number;
  outcomesByReason: Partial<Record<VisitReasonCode, number>>;
}

/**
 * Internal per-visit record for ConsumerVisit rows and the dev-only trace.
 * Holds agent identity and learning values: never put it in player output.
 */
export interface DayVisitRecord {
  visitorIndex: number;
  agentIndex: number;
  archetype: ShopperArchetype;
  pMaxCents: number;
  priceProbability: number;
  finalProbability: number;
  randomDraw: number;
  reasonCode: VisitReasonCode;
  units: number;
  epsilonBefore: number;
  epsilonAfter: number;
  relationshipBefore: number;
  relationshipAfter: number;
}

export interface DayBusinessResult {
  businessId: string;
  visitors: number;
  unitsSoldOrJobs: number;
  /** Units left after the day for a goods business; null for a service business. */
  inventoryUnitsAfter: number | null;
  consumerSummary: DayConsumerSummary;
  visitPlayback: DayVisitPlaybackItem[];
  visits: DayVisitRecord[];
}

export interface DayVisitsResult {
  /** One result per input business, in processing order (business UUID ascending). */
  businesses: DayBusinessResult[];
  /** The pool with updated epsilons; the input is not mutated. */
  agents: ShopperAgent[];
  /** Relationship scores after the day; the input is not mutated. */
  relationships: Map<string, number>;
}

const CANONICAL_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Map key for one shopper's relationship memory with one business. */
export function relationshipKey(agentIndex: number, businessId: string): string {
  return `${agentIndex}|${businessId}`;
}

/** A.14.1 customer-type draw: Bargain if u < 0.40, Loyal if u < 0.80, Premium otherwise. */
export function archetypeForDraw(u: number): ShopperArchetype {
  if (u < 0.4) return "bargain_hunter";
  if (u < 0.8) return "loyal_regular";
  return "premium_buyer";
}

function assertCount(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, got ${value}`);
  }
}

function validate(input: DayVisitsInput): void {
  if (input.agents.length !== SHOPPER_POOL_SIZE) {
    throw new ShopperConfigurationError(`shopper pool must have ${SHOPPER_POOL_SIZE} agents, got ${input.agents.length}`);
  }
  input.agents.forEach((agent, i) => {
    if (agent.agentIndex !== i || agent.archetype !== archetypeForAgentIndex(i)) {
      throw new ShopperConfigurationError(`shopper pool position ${i} does not hold agent ${i} with its fixed archetype`);
    }
  });
  const seen = new Set<string>();
  for (const b of input.businesses) {
    if (!CANONICAL_UUID.test(b.businessId)) {
      throw new RangeError(`businessId must be a canonical lowercase UUID, got "${b.businessId}"`);
    }
    if (seen.has(b.businessId)) throw new RangeError(`duplicate businessId ${b.businessId}`);
    seen.add(b.businessId);
    assertCount("visitorsPerDay", b.template.visitorsPerDay);
    const isService = b.template.jobsPerDayCap !== null;
    if (isService) {
      assertCount("jobsPerDayCap", b.template.jobsPerDayCap as number);
      if (b.inventoryUnits !== null) throw new RangeError(`service business ${b.businessId} must have inventoryUnits null`);
    } else {
      if (b.inventoryUnits === null) throw new RangeError(`goods business ${b.businessId} needs inventoryUnits`);
      assertCount("inventoryUnits", b.inventoryUnits);
    }
  }
}

/**
 * Runs one simulated day of shopper visits for all of a player's businesses.
 * Businesses are processed by UUID ascending and visitors by index ascending, drawing from one
 * shared set of available agents so no shopper visits twice in the turn (F25, A.14.1).
 * Throws ShopperConfigurationError if an archetype runs out of agents: the whole turn must abort.
 */
export function runDayVisits(input: DayVisitsInput): DayVisitsResult {
  validate(input);
  const { simulationVersion, accountId, turnNumber } = input;
  const agents = input.agents.map((a) => ({ ...a }));
  const relationships = new Map(input.relationships);
  const available = new Set<number>(agents.map((a) => a.agentIndex));
  const ordered = [...input.businesses].sort((a, b) => (a.businessId < b.businessId ? -1 : a.businessId > b.businessId ? 1 : 0));

  const businesses = ordered.map((b): DayBusinessResult => {
    const isService = b.template.jobsPerDayCap !== null;
    let inventory = b.inventoryUnits;
    let jobsUsed = 0;
    const visits: DayVisitRecord[] = [];
    const visitors = b.open ? b.template.visitorsPerDay : 0;
    const draw = (visitorIndex: number, purpose: ConsumerRngPurpose): number =>
      rng01(visitorRngKey({ simulationVersion, accountId, businessId: b.businessId, turnNumber, visitorIndex, purpose }));

    for (let visitorIndex = 0; visitorIndex < visitors; visitorIndex++) {
      // F12 / F25: archetype draw, then a distinct unused agent of that archetype.
      const archetype = archetypeForDraw(draw(visitorIndex, "customer-type"));
      const candidates = [...available].filter((i) => agents[i].archetype === archetype).sort((x, y) => x - y);
      if (candidates.length === 0) {
        throw new ShopperConfigurationError(`no unused ${archetype} shopper left for turn ${turnNumber}; abort the turn`);
      }
      const agentIndex = candidates[selectIndex(draw(visitorIndex, "consumer-agent-assignment"), candidates.length)];
      available.delete(agentIndex);

      // F26: purchase intent iff u < P_buy.
      const agent = agents[agentIndex];
      const key = relationshipKey(agentIndex, b.businessId);
      const relationshipBefore = relationships.get(key) ?? INITIAL_RELATIONSHIP;
      const pMaxCents = maxPriceCents(archetype, b.template as BusinessTemplate);
      const p = purchaseProbability({ priceCents: b.priceCents, pMaxCents, archetype, epsilon: agent.epsilon, relationship: relationshipBefore });
      const u = draw(visitorIndex, "consumer-purchase");

      // A.26 §3.5 reason codes; stock/capacity caps per F12.
      let reasonCode: VisitReasonCode;
      if (u < p.pBuy) {
        if (isService ? jobsUsed < (b.template.jobsPerDayCap as number) : (inventory as number) > 0) {
          reasonCode = "bought";
          if (isService) jobsUsed++;
          else inventory = (inventory as number) - 1;
        } else {
          reasonCode = isService ? "service_capacity_full" : "out_of_stock";
        }
      } else {
        reasonCode = p.pSource === 0 ? "over_budget" : "price_rejected";
      }

      // F27 learning.
      const epsilonBefore = agent.epsilon;
      agent.epsilon = nextEpsilon(epsilonBefore, reasonCode, p);
      const relationshipAfter = nextRelationship(relationshipBefore, reasonCode);
      relationships.set(key, relationshipAfter);

      visits.push({
        visitorIndex,
        agentIndex,
        archetype,
        pMaxCents,
        priceProbability: p.pPrice,
        finalProbability: p.pBuy,
        randomDraw: u,
        reasonCode,
        units: reasonCode === "bought" ? 1 : 0,
        epsilonBefore,
        epsilonAfter: agent.epsilon,
        relationshipBefore,
        relationshipAfter,
      });
    }

    const outcomesByReason: Partial<Record<VisitReasonCode, number>> = {};
    for (const v of visits) outcomesByReason[v.reasonCode] = (outcomesByReason[v.reasonCode] ?? 0) + 1;
    const unitsSoldOrJobs = visits.reduce((sum, v) => sum + v.units, 0);
    const purchaseIntents =
      (outcomesByReason.bought ?? 0) + (outcomesByReason.out_of_stock ?? 0) + (outcomesByReason.service_capacity_full ?? 0);

    return {
      businessId: b.businessId,
      visitors,
      unitsSoldOrJobs,
      inventoryUnitsAfter: inventory,
      consumerSummary: { assignedVisitors: visitors, purchaseIntents, fulfilledPurchases: unitsSoldOrJobs, outcomesByReason },
      visitPlayback: visits.map(({ visitorIndex, archetype, reasonCode, units }) => ({ visitorIndex, archetype, reasonCode, units })),
      visits,
    };
  });

  return { businesses, agents, relationships };
}
