export type { ShopperArchetype } from "./archetype.js";
export {
  INITIAL_EPSILON,
  INITIAL_RELATIONSHIP,
  SHOPPER_POOL_SIZE,
  archetypeForAgentIndex,
  createShopperPool,
  type ShopperAgent,
} from "./pool.js";
export {
  ShopperConfigurationError,
  archetypeMultiplier,
  LOYAL_REGULAR_MULTIPLIER,
  purchaseProbability,
  relationshipMultiplier,
  type PurchaseProbability,
  type PurchaseProbabilityInput,
} from "./probability.js";
export {
  experienceSignal,
  nextEpsilon,
  nextRelationship,
  observedBuy,
  type VisitReasonCode,
} from "./learning.js";
export { formatScore, quantizeScore } from "./quantize.js";
export {
  runDayVisits,
  type DayCapacity,
  type DayConsumerSummary,
  type DayVisitBusinessInput,
  type DayVisitBusinessResult,
  type DayVisitInput,
  type DayVisitResult,
  type VisitOutcome,
  type VisitPlaybackEntry,
} from "./dayVisits.js";
