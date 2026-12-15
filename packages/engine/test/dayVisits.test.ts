import { ConsumerSummary, VisitPlaybackItem } from "@spendly/contracts";
import { describe, expect, it } from "vitest";
import frozenText from "../../../tests/fixtures/CONSUMER_AGENT_REFERENCE_RESULTS.txt?raw";
import {
  BUSINESS_TEMPLATES,
  createShopperPool,
  defaultPriceCents,
  initialUnitCostCents,
  maxPriceCents,
  platformFeeCents,
  runDayVisits,
  salesTaxCents,
  ShopperConfigurationError,
  type BusinessTemplate,
  type DayCapacity,
  type DayVisitBusinessInput,
  type DayVisitInput,
  type ShopperAgent,
  type ShopperArchetype,
  type VisitReasonCode,
} from "../src/index.js";

// Fixture identities from A.26 §11 (UUIDv5 over NAMESPACE_URL), computed once with Python's uuid.uuid5:
// account "spendly:consumer-agent-fixture:account:v2.8.3",
// business "spendly:consumer-agent-fixture:business:{slug}" where slug = name.lower().replace(" ", "-").
const VERSION = "2.8.3";
const ACCOUNT = "042e85d6-a987-53de-bb97-f185ac1af3f6";
const FIXTURE_BUSINESS_IDS: Record<string, string> = {
  "Sticker Shop": "a5aa305f-d804-55a7-a565-a86ac31e115c",
  "Candle Studio": "e82427b4-f72b-5c57-b914-e2212d380d53",
  "T-Shirt Printing": "6e53c839-a83f-55b7-847e-5c28415b28e5",
  "Soap Maker": "944657dd-74a6-5e72-a35b-c220a800d331",
  "Lemonade Stand": "e5014813-15d3-5efc-946c-95a27b62e4a8",
  "Baked Goods Stand": "b66669d7-0413-53e5-8307-93cdadd766e3",
  "Sneaker Resale": "56f4a271-6ca7-55a8-9b28-9422b46ea8f6",
  "Book Resale": "ff42ad61-9a06-542c-b2d4-28a01e8a83a8",
  "Vintage Clothing": "847b924b-a94c-5c25-be56-a65e55570193",
  "Toy Resale": "0601a281-6322-5e45-87bc-22315e74685b",
  "Tech Accessories": "c7021530-26a4-5c4a-bbdf-7efb15ebcd08",
  "Plant Nursery": "d3794fe8-b9f4-5086-a838-5ba5b667cc29",
  Tutoring: "c3a7f21e-e833-5909-9b52-79ccc2b84ac1",
  "Graphic Design Studio": "97f078cb-b772-5cec-8af1-85a412130ca6",
  "Pet Sitting": "4bac5b88-0201-577a-9ce7-208d361c5001",
  "Lawn Care": "6226d21b-4d6c-5507-891a-0b760d11b11d",
  "Car Wash": "520b7a2e-eccf-524e-8cc6-d7eeb8e0cb18",
  "Bicycle Repair": "01178dd7-0ef2-5300-a2b6-c1a90c83b7ea",
};

const ARCHETYPES: ShopperArchetype[] = ["bargain_hunter", "loyal_regular", "premium_buyer"];

function pMaxFor(template: BusinessTemplate): Record<ShopperArchetype, number> {
  return Object.fromEntries(ARCHETYPES.map((a) => [a, maxPriceCents(a, template)])) as Record<
    ShopperArchetype,
    number
  >;
}

function template(name: string): BusinessTemplate {
  const found = BUSINESS_TEMPLATES.find((t) => t.name === name);
  if (!found) throw new Error(`no template ${name}`);
  return found;
}

function business(name: string, overrides: Partial<DayVisitBusinessInput> = {}): DayVisitBusinessInput {
  const t = template(name);
  const capacity: DayCapacity =
    t.packUnits !== null
      ? { kind: "inventory", unitsAvailable: 100 }
      : { kind: "service", jobsRemaining: t.jobsPerDayCap ?? 0 };
  return {
    businessId: FIXTURE_BUSINESS_IDS[name],
    open: true,
    priceCents: defaultPriceCents(t),
    pMaxCents: pMaxFor(t),
    visitorsPerDay: t.visitorsPerDay,
    capacity,
    relationships: new Map(),
    ...overrides,
  };
}

function day(businesses: DayVisitBusinessInput[], turnNumber = 1, agents?: ShopperAgent[]): DayVisitInput {
  return { simulationVersion: VERSION, accountId: ACCOUNT, turnNumber, agents: agents ?? createShopperPool(), businesses };
}

function reasons(r: { visitPlayback: { reasonCode: VisitReasonCode }[] }): VisitReasonCode[] {
  return r.visitPlayback.map((v) => v.reasonCode);
}

describe("runDayVisits reason codes (A.26 §3.5)", () => {
  it("bought / price_rejected below p_max; over_budget at or above it (default Sticker price $2.00)", () => {
    const seen = new Set<VisitReasonCode>();
    for (let turn = 1; turn <= 10; turn++) {
      const [r] = runDayVisits(day([business("Sticker Shop")], turn)).businesses;
      for (const o of r.outcomes) {
        seen.add(o.reasonCode);
        // Bargain p_max is $1.00 (≤ $2.00), so P_source = 0; Loyal ($2.40) and Premium ($4.00) can buy.
        if (o.archetype === "bargain_hunter") expect(o.reasonCode).toBe("over_budget");
        else expect(["bought", "price_rejected"]).toContain(o.reasonCode);
        if (o.reasonCode === "price_rejected") expect(o.probability.pBuy).toBeGreaterThan(0);
      }
    }
    expect([...seen].sort()).toEqual(["bought", "over_budget", "price_rejected"]);
  });

  it("over_budget when price = p_max for every archetype (P_source = 0)", () => {
    const t = template("Sticker Shop");
    const atPremiumMax = maxPriceCents("premium_buyer", t);
    const [r] = runDayVisits(day([business("Sticker Shop", { priceCents: atPremiumMax })])).businesses;
    expect(r.visitors).toBe(8);
    expect(reasons(r).every((x) => x === "over_budget")).toBe(true);
    expect(r.consumerSummary.purchaseIntents).toBe(0);
    expect(r.unitsSoldOrJobs).toBe(0);
  });

  it("price = p_max is over_budget but one cent below is not (Bargain p_max boundary)", () => {
    const t = template("Sticker Shop");
    const bargainMax = maxPriceCents("bargain_hunter", t);
    const at = runDayVisits(day([business("Sticker Shop", { priceCents: bargainMax })])).businesses[0];
    const below = runDayVisits(day([business("Sticker Shop", { priceCents: bargainMax - 1 })])).businesses[0];
    at.outcomes.filter((o) => o.archetype === "bargain_hunter").forEach((o) => expect(o.reasonCode).toBe("over_budget"));
    below.outcomes
      .filter((o) => o.archetype === "bargain_hunter")
      .forEach((o) => expect(o.reasonCode).not.toBe("over_budget"));
  });

  it("out_of_stock when inventory is 0: intents become out_of_stock, nothing sold", () => {
    const [r] = runDayVisits(
      day([business("Sticker Shop", { capacity: { kind: "inventory", unitsAvailable: 0 } })]),
    ).businesses;
    expect(r.consumerSummary.purchaseIntents).toBeGreaterThan(0);
    expect(r.unitsSoldOrJobs).toBe(0);
    expect(r.consumerSummary.outcomesByReason.out_of_stock).toBe(r.consumerSummary.purchaseIntents);
    expect(reasons(r)).not.toContain("bought");
  });

  it("stock caps sales in visitor order (F12): with 1 unit only the first intent buys", () => {
    const [r] = runDayVisits(
      day([business("Sticker Shop", { capacity: { kind: "inventory", unitsAvailable: 1 } })]),
    ).businesses;
    const intents = r.outcomes.filter((o) => o.purchaseIntent);
    expect(intents.length).toBeGreaterThan(1);
    expect(intents[0].reasonCode).toBe("bought");
    intents.slice(1).forEach((o) => expect(o.reasonCode).toBe("out_of_stock"));
    expect(r.unitsSoldOrJobs).toBe(1);
  });

  it("service_capacity_full once the day's jobs are used", () => {
    const [r] = runDayVisits(
      day([business("Tutoring", { capacity: { kind: "service", jobsRemaining: 0 } })]),
    ).businesses;
    expect(r.consumerSummary.purchaseIntents).toBeGreaterThan(0);
    expect(r.consumerSummary.outcomesByReason.service_capacity_full).toBe(r.consumerSummary.purchaseIntents);
    expect(r.unitsSoldOrJobs).toBe(0);
  });

  it("business_closed: no visitors, no draws, no agents used; reason kept for audit only", () => {
    const pool = createShopperPool();
    const result = runDayVisits(day([business("Sticker Shop", { open: false })], 1, pool));
    const [r] = result.businesses;
    expect(r.visitors).toBe(0);
    expect(r.visitPlayback).toEqual([]);
    expect(r.consumerSummary).toEqual({ assignedVisitors: 0, purchaseIntents: 0, fulfilledPurchases: 0, outcomesByReason: {} });
    expect(r.auditReasonCode).toBe("business_closed");
    expect(result.agents).toEqual(pool);
  });
});

describe("runDayVisits invariants and contract shape", () => {
  const twoBusinesses = [business("Sticker Shop"), business("Tutoring")];

  it("playback length = visitors, units sum = unitsSoldOrJobs, reason counts match the summary", () => {
    for (let turn = 1; turn <= 10; turn++) {
      for (const r of runDayVisits(day(twoBusinesses, turn)).businesses) {
        expect(r.visitPlayback).toHaveLength(r.visitors);
        expect(r.visitPlayback.map((v) => v.visitorIndex)).toEqual([...Array(r.visitors).keys()]);
        expect(r.visitPlayback.reduce((s, v) => s + v.units, 0)).toBe(r.unitsSoldOrJobs);
        const counts: Partial<Record<VisitReasonCode, number>> = {};
        r.visitPlayback.forEach((v) => (counts[v.reasonCode] = (counts[v.reasonCode] ?? 0) + 1));
        expect(r.consumerSummary.outcomesByReason).toEqual(counts);
        expect(r.consumerSummary.assignedVisitors).toBe(r.visitors);
        expect(r.consumerSummary.fulfilledPurchases).toBe(r.unitsSoldOrJobs);
      }
    }
  });

  it("validates against the #82 Zod schemas (strict: exactly four playback keys)", () => {
    for (const r of runDayVisits(day(twoBusinesses)).businesses) {
      expect(ConsumerSummary.safeParse(r.consumerSummary).success).toBe(true);
      r.visitPlayback.forEach((v) => {
        expect(Object.keys(v).sort()).toEqual(["archetype", "reasonCode", "units", "visitorIndex"]);
        expect(VisitPlaybackItem.safeParse(v).success).toBe(true);
      });
    }
  });

  it("no agent is used twice in one turn across businesses (A.26 §3.6 test 2)", () => {
    const result = runDayVisits(day(twoBusinesses));
    const agentIndexes = result.businesses.flatMap((r) => r.outcomes.map((o) => o.agentIndex));
    expect(new Set(agentIndexes).size).toBe(agentIndexes.length);
    result.businesses.forEach((r) => r.outcomes.forEach((o) => expect(result.agents[o.agentIndex].archetype).toBe(o.archetype)));
  });

  it("processes businesses in UUID order regardless of input order", () => {
    const a = runDayVisits(day([business("Sticker Shop"), business("Tutoring")]));
    const b = runDayVisits(day([business("Tutoring"), business("Sticker Shop")]));
    expect(b).toEqual(a);
    const ids = a.businesses.map((r) => r.businessId);
    expect(ids).toEqual([...ids].sort());
  });

  it("is deterministic and does not change its inputs (A.26 §3.6 test 8)", () => {
    const pool = createShopperPool();
    const rel = new Map([[3, 0.7]]);
    const input = day([business("Sticker Shop", { relationships: rel })], 4, pool);
    const first = runDayVisits(input);
    expect(runDayVisits(input)).toEqual(first);
    expect(pool).toEqual(createShopperPool());
    expect([...rel]).toEqual([[3, 0.7]]);
  });

  it("rejects duplicate businesses and an exhausted archetype pool", () => {
    expect(() => runDayVisits(day([business("Sticker Shop"), business("Sticker Shop")]))).toThrow(RangeError);
    const emptyPool: ShopperAgent[] = [];
    expect(() => runDayVisits(day([business("Sticker Shop")], 1, emptyPool))).toThrow(ShopperConfigurationError);
  });
});

// A.26 §11.1 careful-player harness: the money steps below only replay the fixture's own assumptions so the
// test can compare whole rows; the engine code under test is runDayVisits (units sold per day).
interface FixtureRow {
  name: string;
  visitors: number;
  units: number;
  gross: number;
  tax: number;
  fee: number;
  supplies: number;
  minWallet: number;
  endWallet: number;
}

const dollars = (cents: number): string =>
  `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function replayThirtyTurns(name: string): FixtureRow {
  const t = template(name);
  const price = defaultPriceCents(t);
  const unitCost = initialUnitCostCents(t);
  const pack = t.packUnits;
  let inventory = 0;
  let wallet = 10000 + (t.model === "physical" ? 10000 : 0);
  if (pack !== null) {
    wallet -= pack * unitCost;
    inventory += pack;
  }
  let agents = createShopperPool();
  let relationships = new Map<number, number>();
  let units = 0, gross = 0, tax = 0, fee = 0, supplies = 0;
  let minWallet = wallet;
  for (let turn = 1; turn <= 30; turn++) {
    const capacity: DayCapacity =
      pack !== null ? { kind: "inventory", unitsAvailable: inventory } : { kind: "service", jobsRemaining: t.jobsPerDayCap ?? 0 };
    const result = runDayVisits(day([business(name, { capacity, relationships })], turn, agents));
    const [r] = result.businesses;
    agents = result.agents;
    relationships = r.relationships;
    const sold = r.unitsSoldOrJobs;
    if (pack !== null) inventory -= sold;
    units += sold;
    const g = price * sold;
    const tx = salesTaxCents(g);
    const f = t.model === "online" ? platformFeeCents(g) : 0;
    wallet += g - tx - f;
    gross += g; tax += tx; fee += f;
    if (pack !== null && inventory <= 1 && wallet - pack * unitCost >= 0) {
      wallet -= pack * unitCost;
      supplies += pack * unitCost;
      inventory += pack;
    }
    if (turn === 30 && t.model === "physical") wallet -= 1800 + 1706;
    minWallet = Math.min(minWallet, wallet);
  }
  return { name, visitors: t.visitorsPerDay, units, gross, tax, fee, supplies, minWallet, endWallet: wallet };
}

function frozenRows(): Map<string, string> {
  const rows = new Map<string, string>();
  for (const line of frozenText.split("\n")) {
    const cells = line.split("|").map((c: string) => c.trim());
    if (cells.length === 11 && FIXTURE_BUSINESS_IDS[cells[1]]) rows.set(cells[1], line.trim());
  }
  return rows;
}

describe("30-turn replay against the frozen golden output (A.26 §11.2)", () => {
  const frozen = frozenRows();

  it("found all 18 rows in CONSUMER_AGENT_REFERENCE_RESULTS.txt", () => {
    expect(frozen.size).toBe(18);
  });

  it.each(Object.keys(FIXTURE_BUSINESS_IDS))("%s matches its frozen row exactly", (name) => {
    const r = replayThirtyTurns(name);
    const line =
      `| ${r.name} | ${r.visitors} | ${r.units} | ${dollars(r.gross)} | ${dollars(r.tax)} | ${dollars(r.fee)} | ` +
      `${dollars(r.supplies)} | ${dollars(r.minWallet)} | ${dollars(r.endWallet)} |`;
    expect(line).toBe(frozen.get(name));
  });
});
