// F25 / A.26 §3.2: the persistent 100-shopper pool for one player simulation world.
import type { ShopperArchetype } from "./archetype.js";

export const SHOPPER_POOL_SIZE = 100;
/** Initial price-sensitivity exponent for every shopper (A.26 §3.1). */
export const INITIAL_EPSILON = 1.2;
/** Initial per-business relationship score on first encounter (A.26 §3.4). */
export const INITIAL_RELATIONSHIP = 0.5;

export interface ShopperAgent {
  agentIndex: number;
  archetype: ShopperArchetype;
  epsilon: number;
}

/** Fixed index ranges, no shuffle (A.14.1): 0–39 Bargain Hunter, 40–79 Loyal Regular, 80–99 Premium Buyer. */
export function archetypeForAgentIndex(agentIndex: number): ShopperArchetype {
  if (!Number.isInteger(agentIndex) || agentIndex < 0 || agentIndex >= SHOPPER_POOL_SIZE) {
    throw new RangeError(`agentIndex must be an integer in [0, ${SHOPPER_POOL_SIZE - 1}], got ${agentIndex}`);
  }
  if (agentIndex < 40) return "bargain_hunter";
  if (agentIndex < 80) return "loyal_regular";
  return "premium_buyer";
}

/** The deterministic initial pool: 40/40/20 by fixed index, epsilon 1.20 each. */
export function createShopperPool(): ShopperAgent[] {
  return Array.from({ length: SHOPPER_POOL_SIZE }, (_, agentIndex) => ({
    agentIndex,
    archetype: archetypeForAgentIndex(agentIndex),
    epsilon: INITIAL_EPSILON,
  }));
}
