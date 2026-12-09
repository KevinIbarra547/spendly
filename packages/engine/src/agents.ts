// Persistent shopper pool and deterministic visitor assignment (F25, SPEC A.14.1 / A.26).
import { rng01, pick, uuid5, NAMESPACE_URL } from "./rng.ts";
import { agentArchetype, POOL_SIZE, type Archetype } from "./catalog.ts";

export const SIMULATION_VERSION = "2.8.3";
export const FIXTURE_ACCOUNT = uuid5(NAMESPACE_URL, "spendly:consumer-agent-fixture:account:v2.8.3");
export const fixtureBusinessId = (name: string): string =>
  uuid5(NAMESPACE_URL, "spendly:consumer-agent-fixture:business:" + name.toLowerCase().replace(/ /g, "-"));

export interface Assignment { businessId: string; visitorIndex: number; agentIndex: number; archetype: Archetype; }

/** One distinct agent per visitor slot across all active businesses for the turn (UUID ascending, index ascending). */
export function assignAgentsForTurn(
  businesses: ReadonlyArray<{ id: string; visitors: number }>, turn: number,
  account = FIXTURE_ACCOUNT, version = SIMULATION_VERSION,
): Assignment[] {
  const available = new Set<number>(Array.from({ length: POOL_SIZE }, (_, i) => i));
  const out: Assignment[] = [];
  for (const b of [...businesses].sort((a, c) => (a.id < c.id ? -1 : a.id > c.id ? 1 : 0))) {
    for (let vi = 0; vi < b.visitors; vi++) {
      const uType = rng01([version, account, b.id, turn, vi, "customer-type"]);
      const archetype: Archetype = uType < 0.4 ? "bargain" : uType < 0.8 ? "loyal" : "premium";
      const candidates = [...available].filter((i) => agentArchetype(i) === archetype).sort((a, c) => a - c);
      if (candidates.length === 0) throw new Error("archetype pool exhausted; pool-size contract is invalid");
      const agentIndex = candidates[pick(rng01([version, account, b.id, turn, vi, "consumer-agent-assignment"]), candidates.length)];
      available.delete(agentIndex);
      out.push({ businessId: b.id, visitorIndex: vi, agentIndex, archetype });
    }
  }
  return out;
}

export const purchaseRoll = (businessId: string, turn: number, vi: number, account = FIXTURE_ACCOUNT, version = SIMULATION_VERSION): number =>
  rng01([version, account, businessId, turn, vi, "consumer-purchase"]);
