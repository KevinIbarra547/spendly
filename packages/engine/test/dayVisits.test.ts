// Tests for runDayVisits (#85): F12, F25–F27, A.26 §3.2–3.6, A.14.1, BU6 criterion 1.
import { describe, expect, it } from "vitest";
import { VisitPlaybackItem } from "../../contracts/src/index.js";
import {
  BUSINESS_TEMPLATES,
  INITIAL_EPSILON,
  ShopperConfigurationError,
  createShopperPool,
  defaultPriceCents,
  initialUnitCostCents,
  maxPriceCents,
  platformFeeCents,
  relationshipKey,
  runDayVisits,
  salesTaxCents,
  type BusinessTemplate,
  type DayBusinessInput,
  type DayBusinessResult,
  type DayVisitsInput,
} from "../src/index.js";
import vectors from "./vectors/consumer-reference.json" with { type: "json" };
import frozenText from "../../../tests/fixtures/CONSUMER_AGENT_REFERENCE_RESULTS.txt?raw";

// Fixture identities, frozen in A.26 §11.1 (uuid5(NAMESPACE_URL, "spendly:consumer-agent-fixture:...")).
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

const template = (name: string): BusinessTemplate => {
  const t = BUSINESS_TEMPLATES.find((x) => x.name === name);
  if (!t) throw new Error(`no template ${name}`);
  return t;
};

// MOCK test identities (not fixture data).
const BIZ_A = "11111111-1111-4111-8111-111111111111";
const BIZ_B = "22222222-2222-4222-8222-222222222222";

function day(businesses: DayBusinessInput[], overrides: Partial<DayVisitsInput> = {}): DayVisitsInput {
  return {
    simulationVersion: VERSION,
    accountId: ACCOUNT,
    turnNumber: 1,
    agents: createShopperPool(),
    relationships: new Map(),
    businesses,
    ...overrides,
  };
}

function goods(businessId: string, priceCents: number, inventoryUnits: number, open = true): DayBusinessInput {
  return { businessId, template: template("Sticker Shop"), priceCents, inventoryUnits, open };
}

function service(businessId: string, priceCents: number, open = true): DayBusinessInput {
  return { businessId, template: template("Tutoring"), priceCents, inventoryUnits: null, open };
}

/** BU6 criterion 1 / acceptance 3: playback order, length and counts reconcile. */
function expectReconciled(r: DayBusinessResult): void {
  expect(r.visitPlayback.map((v) => v.visitorIndex)).toEqual([...Array(r.visitors).keys()]);
  expect(r.visitPlayback).toHaveLength(r.visitors);
  expect(r.visitPlayback.reduce((s, v) => s + v.units, 0)).toBe(r.unitsSoldOrJobs);
  const counts: Record<string, number> = {};
  for (const v of r.visitPlayback) counts[v.reasonCode] = (counts[v.reasonCode] ?? 0) + 1;
  expect(r.consumerSummary.outcomesByReason).toEqual(counts);
  expect(r.consumerSummary.assignedVisitors).toBe(r.visitors);
  expect(r.consumerSummary.fulfilledPurchases).toBe(r.unitsSoldOrJobs);
  for (const item of r.visitPlayback) {
    expect(Object.keys(item).sort()).toEqual(["archetype", "reasonCode", "units", "visitorIndex"]);
    expect(VisitPlaybackItem.safeParse(item).success).toBe(true);
  }
}

describe("runDayVisits reason codes (A.26 §3.5)", () => {
  it("price at or above every p_max gives over_budget for every visitor, with no learning", () => {
    const price = maxPriceCents("premium_buyer", template("Sticker Shop")); // >= all three p_max
    const r = runDayVisits(day([goods(BIZ_A, price, 10)]));
    const b = r.businesses[0];
    expect(b.visitors).toBe(8);
    expect(b.visitPlayback.every((v) => v.reasonCode === "over_budget" && v.units === 0)).toBe(true);
    expect(b.consumerSummary.purchaseIntents).toBe(0);
    expect(b.visits.every((v) => v.epsilonAfter === v.epsilonBefore && v.relationshipAfter === v.relationshipBefore)).toBe(true);
    expectReconciled(b);
  });

  it("price one cent below Bargain p_max is never over_budget for a Bargain Hunter", () => {
    const price = maxPriceCents("bargain_hunter", template("Sticker Shop")) - 1;
    for (let turnNumber = 1; turnNumber <= 10; turnNumber++) {
      const b = runDayVisits(day([goods(BIZ_A, price, 10)], { turnNumber })).businesses[0];
      for (const v of b.visits) expect(v.reasonCode).not.toBe("over_budget");
    }
  });

  it("price 0 means every visitor intends to buy; stock 0 turns every intent into out_of_stock", () => {
    const r = runDayVisits(day([goods(BIZ_A, 0, 0)]));
    const b = r.businesses[0];
    expect(b.visitPlayback.every((v) => v.reasonCode === "out_of_stock" && v.units === 0)).toBe(true);
    expect(b.consumerSummary.purchaseIntents).toBe(8);
    expect(b.inventoryUnitsAfter).toBe(0);
    for (const v of b.visits) {
      expect(v.epsilonAfter).toBe(v.epsilonBefore); // no epsilon update for stockout after intent
      expect(v.relationshipAfter).toBe(0.48); // -0.02
    }
    expectReconciled(b);
  });

  it("limited stock sells first-come by visitor index, then out_of_stock", () => {
    const b = runDayVisits(day([goods(BIZ_A, 0, 3)])).businesses[0];
    expect(b.visitPlayback.map((v) => v.reasonCode)).toEqual([
      "bought", "bought", "bought", "out_of_stock", "out_of_stock", "out_of_stock", "out_of_stock", "out_of_stock",
    ]);
    expect(b.unitsSoldOrJobs).toBe(3);
    expect(b.inventoryUnitsAfter).toBe(0);
    for (const v of b.visits.slice(0, 3)) expect(v.relationshipAfter).toBe(0.52);
    expectReconciled(b);
  });

  it("service capacity fills at the job cap, then service_capacity_full", () => {
    const b = runDayVisits(day([service(BIZ_A, 0)])).businesses[0];
    const cap = template("Tutoring").jobsPerDayCap as number;
    expect(b.unitsSoldOrJobs).toBe(cap);
    expect(b.visitPlayback.slice(0, cap).every((v) => v.reasonCode === "bought")).toBe(true);
    expect(b.visitPlayback.slice(cap).every((v) => v.reasonCode === "service_capacity_full")).toBe(true);
    expect(b.inventoryUnitsAfter).toBeNull();
    expectReconciled(b);
  });

  it("a closed business gets zero visitors and no playback (business_closed never appears)", () => {
    const b = runDayVisits(day([goods(BIZ_A, 200, 10, false)])).businesses[0];
    expect(b.visitors).toBe(0);
    expect(b.visitPlayback).toEqual([]);
    expect(b.consumerSummary).toEqual({ assignedVisitors: 0, purchaseIntents: 0, fulfilledPurchases: 0, outcomesByReason: {} });
    expect(b.inventoryUnitsAfter).toBe(10);
  });

  it("produces price_rejected and bought at the default price", () => {
    const seen = new Set<string>();
    for (let turnNumber = 1; turnNumber <= 5; turnNumber++) {
      const b = runDayVisits(day([goods(BIZ_A, 200, 100)], { turnNumber })).businesses[0];
      b.visitPlayback.forEach((v) => seen.add(v.reasonCode));
      expectReconciled(b);
    }
    expect(seen).toContain("bought");
    expect(seen).toContain("price_rejected");
  });
});

describe("runDayVisits assignment and determinism (F25, A.26 §3.6 tests 2 and 8)", () => {
  const input = () => day([goods(BIZ_B, 200, 10), service(BIZ_A, 400)]);

  it("processes businesses by UUID ascending and never reuses a shopper in one turn", () => {
    const r = runDayVisits(input());
    expect(r.businesses.map((b) => b.businessId)).toEqual([BIZ_A, BIZ_B]);
    const agents = r.businesses.flatMap((b) => b.visits.map((v) => v.agentIndex));
    expect(agents).toHaveLength(16);
    expect(new Set(agents).size).toBe(16);
    for (const b of r.businesses) {
      for (const v of b.visits) expect(r.agents[v.agentIndex].archetype).toBe(v.archetype);
      expectReconciled(b);
    }
  });

  it("is identical on replay and does not mutate its input", () => {
    const a = input();
    const before = JSON.stringify(a.agents);
    const first = runDayVisits(a);
    expect(JSON.stringify(a.agents)).toBe(before);
    expect(a.relationships.size).toBe(0);
    const second = runDayVisits(input());
    expect(second.businesses).toEqual(first.businesses);
    expect(second.agents).toEqual(first.agents);
    expect([...second.relationships]).toEqual([...first.relationships]);
  });

  it("aborts when an archetype runs out of shoppers", () => {
    const many = Array.from({ length: 13 }, (_, i) => ({
      ...goods(`${String(i).padStart(8, "0")}-0000-4000-8000-000000000000`, 200, 10),
    }));
    expect(() => runDayVisits(day(many))).toThrow(ShopperConfigurationError);
  });

  it("rejects bad input", () => {
    expect(() => runDayVisits(day([goods("AAAAAAAA-1111-4111-8111-111111111111", 200, 10)]))).toThrow(RangeError);
    expect(() => runDayVisits(day([goods(BIZ_A, 200, 10), goods(BIZ_A, 200, 10)]))).toThrow(RangeError);
    expect(() => runDayVisits(day([goods(BIZ_A, 200, -1)]))).toThrow(RangeError);
    expect(() => runDayVisits(day([{ ...service(BIZ_A, 200), inventoryUnits: 5 }]))).toThrow(RangeError);
    expect(() => runDayVisits(day([goods(BIZ_A, 200, 10)], { agents: createShopperPool().slice(1) }))).toThrow(ShopperConfigurationError);
  });

  it("uses stored relationship memory and starts new pairs at 0.50", () => {
    const r = runDayVisits(day([goods(BIZ_A, 0, 0)], { relationships: new Map([[relationshipKey(0, BIZ_A), 0.01]]) }));
    for (const v of r.businesses[0].visits) {
      expect(v.relationshipBefore).toBe(v.agentIndex === 0 ? 0.01 : 0.5);
      expect(r.relationships.get(relationshipKey(v.agentIndex, BIZ_A))).toBe(v.relationshipAfter);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Golden replay: the A.26 §11.1 careful-player 30-turn scenario for every MVP template.
// The restock/wallet steps below are TEST-ONLY copies of the fixture's assumptions; the visits
// themselves come from runDayVisits. Output must equal CONSUMER_AGENT_REFERENCE_RESULTS.txt.
// ---------------------------------------------------------------------------------------------

interface ReplayRow {
  units: number; gross: number; tax: number; fee: number; supplies: number; minWallet: number; endWallet: number;
}

function replay(name: string, onDay?: (turn: number, r: DayBusinessResult) => void): ReplayRow {
  const t = template(name);
  const businessId = FIXTURE_BUSINESS_IDS[name];
  const price = defaultPriceCents(t);
  const unitCost = initialUnitCostCents(t);
  const pack = t.packUnits;
  let wallet = 10000 + (t.model === "physical" ? 10000 : 0);
  let inventory: number | null = null;
  if (pack !== null) {
    wallet -= pack * unitCost;
    inventory = pack;
  }
  let agents = createShopperPool();
  let relationships = new Map<string, number>();
  const row: ReplayRow = { units: 0, gross: 0, tax: 0, fee: 0, supplies: 0, minWallet: wallet, endWallet: 0 };
  for (let turn = 1; turn <= 30; turn++) {
    const r = runDayVisits({
      simulationVersion: VERSION, accountId: ACCOUNT, turnNumber: turn, agents, relationships,
      businesses: [{ businessId, template: t, priceCents: price, inventoryUnits: inventory, open: true }],
    });
    agents = r.agents;
    relationships = r.relationships;
    const b = r.businesses[0];
    onDay?.(turn, b);
    inventory = b.inventoryUnitsAfter;
    const gross = price * b.unitsSoldOrJobs;
    const tax = salesTaxCents(gross);
    const fee = t.model === "online" ? platformFeeCents(gross) : 0;
    wallet += gross - tax - fee;
    row.units += b.unitsSoldOrJobs; row.gross += gross; row.tax += tax; row.fee += fee;
    if (pack !== null && (inventory as number) <= 1) {
      const cost = pack * unitCost;
      if (wallet - cost >= 0) {
        wallet -= cost;
        row.supplies += cost;
        inventory = (inventory as number) + pack;
      }
    }
    if (turn === 30 && t.model === "physical") wallet -= 1800 + 1706;
    row.minWallet = Math.min(row.minWallet, wallet);
  }
  row.endWallet = wallet;
  return row;
}

const dollarsToCents = (s: string): number => Math.round(Number(s.replace(/[$,]/g, "")) * 100);

function frozenRows(): Map<string, ReplayRow & { visitors: number }> {
  const rows = new Map<string, ReplayRow & { visitors: number }>();
  for (const line of frozenText.split("\n")) {
    const cells = line.split("|").map((c) => c.trim()).filter((c) => c.length > 0);
    if (cells.length !== 9 || !(cells[0] in FIXTURE_BUSINESS_IDS)) continue;
    const [name, visitors, units, gross, tax, fee, supplies, minWallet, endWallet] = cells;
    rows.set(name, {
      visitors: Number(visitors), units: Number(units), gross: dollarsToCents(gross), tax: dollarsToCents(tax),
      fee: dollarsToCents(fee), supplies: dollarsToCents(supplies), minWallet: dollarsToCents(minWallet), endWallet: dollarsToCents(endWallet),
    });
  }
  return rows;
}

describe("golden replay (A.26 §11.2, CONSUMER_AGENT_REFERENCE_RESULTS.txt)", () => {
  const frozen = frozenRows();

  it("reads all 18 frozen rows", () => {
    expect(frozen.size).toBe(18);
  });

  it.each(Object.keys(FIXTURE_BUSINESS_IDS))("%s matches the frozen 30-turn row exactly", (name) => {
    const want = frozen.get(name);
    expect(want).toBeDefined();
    const { visitors, ...expected } = want!;
    expect(template(name).visitorsPerDay).toBe(visitors);
    expect(replay(name)).toEqual(expected);
  });

  it(`matches all ${vectors.learningSteps.length} recorded visitor steps`, () => {
    const byBiz = new Map<string, typeof vectors.learningSteps>();
    for (const s of vectors.learningSteps) byBiz.set(s.biz, [...(byBiz.get(s.biz) ?? []), s]);
    let checked = 0;
    for (const [name, steps] of byBiz) {
      const visits = new Map<string, DayBusinessResult["visits"][number]>();
      replay(name, (turn, b) => b.visits.forEach((v) => visits.set(`${turn}|${v.visitorIndex}`, v)));
      for (const s of steps) {
        const v = visits.get(`${s.turn}|${s.vi}`);
        const where = `${name} turn ${s.turn} visitor ${s.vi}`;
        expect(v, where).toBeDefined();
        expect(v!.agentIndex, where).toBe(s.agent);
        expect(v!.archetype, where).toBe(s.archetype);
        expect(v!.pMaxCents, where).toBe(s.pmax);
        expect(v!.randomDraw, where).toBe(s.u);
        expect(v!.reasonCode, where).toBe(s.reason);
        expect(v!.epsilonBefore, where).toBe(s.eps);
        expect(v!.relationshipBefore, where).toBe(s.rel);
        expect(v!.epsilonAfter, where).toBe(s.epsAfter);
        expect(v!.relationshipAfter, where).toBe(s.relAfter);
        checked++;
      }
    }
    expect(checked).toBe(vectors.learningSteps.length);
  });

  it("starts every shopper at epsilon 1.20 on turn 1", () => {
    replay("Sticker Shop", (turn, b) => {
      if (turn === 1) for (const v of b.visits) expect(v.epsilonBefore).toBe(INITIAL_EPSILON);
    });
  });
});
