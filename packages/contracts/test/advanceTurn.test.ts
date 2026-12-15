// Contract tests for AdvanceTurnResponse, VisitPlaybackItem and ConsumerSummary (SPEC.md A.22, #82).
// MOCK DATA: the numbers below are made-up test values that only exercise the shape. They are not game results.
import { describe, expect, it } from "vitest";
import { AdvanceTurnResponse, ConsumerSummary, VisitPlaybackItem } from "../src/index.js";

const BIZ = "11111111-1111-4111-8111-111111111111";

function validResponse() {
  return {
    turnNumber: 3,
    status: "completed" as const,
    walletBalanceCents: 10250,
    businessResults: [
      {
        businessId: BIZ,
        visitors: 3,
        unitsSoldOrJobs: 1,
        grossRevenueCents: 250,
        salesTaxCents: 18,
        platformFeeCents: 0,
        eventId: null,
        why: ["MOCK: one shopper bought a sticker pack."],
        consumerSummary: {
          assignedVisitors: 3,
          purchaseIntents: 1,
          fulfilledPurchases: 1,
          outcomesByReason: { bought: 1, price_rejected: 1, over_budget: 1 },
        },
        visitPlayback: [
          { visitorIndex: 0, archetype: "bargain_hunter" as const, reasonCode: "over_budget" as const, units: 0 },
          { visitorIndex: 1, archetype: "loyal_regular" as const, reasonCode: "bought" as const, units: 1 },
          { visitorIndex: 2, archetype: "premium_buyer" as const, reasonCode: "price_rejected" as const, units: 0 },
        ],
      },
    ],
    stockEvent: null,
    monthEndReport: null,
  };
}

describe("AdvanceTurnResponse", () => {
  it("accepts a valid response", () => {
    expect(AdvanceTurnResponse.safeParse(validResponse()).success).toBe(true);
  });

  it("accepts a stock event and a month-end report", () => {
    const r = {
      ...validResponse(),
      stockEvent: { eventType: "MOCK_EVENT", cardStatus: "pending" },
      monthEndReport: { reportId: "33333333-3333-4333-8333-333333333333", periodEndTurn: 30 },
    };
    expect(AdvanceTurnResponse.safeParse(r).success).toBe(true);
  });

  it("accepts every reason code and an empty playback", () => {
    for (const reasonCode of ["bought", "price_rejected", "over_budget", "out_of_stock", "service_capacity_full", "business_closed"]) {
      expect(VisitPlaybackItem.safeParse({ visitorIndex: 0, archetype: "premium_buyer", reasonCode, units: 0 }).success).toBe(true);
    }
    const r = validResponse();
    r.businessResults[0].visitPlayback = [];
    expect(AdvanceTurnResponse.safeParse(r).success).toBe(true);
  });

  it.each(["consumerAgentId", "epsilon", "relationshipScore", "agentIndex"])("rejects playback item with extra key %s", (key) => {
    const r = validResponse();
    (r.businessResults[0].visitPlayback[0] as Record<string, unknown>)[key] = key === "consumerAgentId" ? BIZ : 0.5;
    expect(AdvanceTurnResponse.safeParse(r).success).toBe(false);
  });

  it("rejects a playback item missing a key", () => {
    const { units: _units, ...partial } = validResponse().businessResults[0].visitPlayback[0];
    expect(VisitPlaybackItem.safeParse(partial).success).toBe(false);
  });

  it("rejects an unknown reason code", () => {
    const r = validResponse();
    (r.businessResults[0].visitPlayback[0] as Record<string, unknown>).reasonCode = "too_expensive";
    expect(AdvanceTurnResponse.safeParse(r).success).toBe(false);
  });

  it("rejects an unknown archetype", () => {
    const r = validResponse();
    (r.businessResults[0].visitPlayback[0] as Record<string, unknown>).archetype = "window_shopper";
    expect(AdvanceTurnResponse.safeParse(r).success).toBe(false);
  });

  it.each(["walletBalanceCents"])("rejects non-integer cents in %s", (key) => {
    const r = validResponse() as Record<string, unknown>;
    r[key] = 102.5;
    expect(AdvanceTurnResponse.safeParse(r).success).toBe(false);
  });

  it.each(["grossRevenueCents", "salesTaxCents", "platformFeeCents"])("rejects non-integer or string cents in %s", (key) => {
    for (const bad of [2.5, "250", Number.MAX_SAFE_INTEGER + 2]) {
      const r = validResponse();
      (r.businessResults[0] as Record<string, unknown>)[key] = bad;
      expect(AdvanceTurnResponse.safeParse(r).success).toBe(false);
    }
  });

  it("rejects negative or fractional counts", () => {
    for (const [key, bad] of [["visitors", -1], ["unitsSoldOrJobs", 0.5]] as const) {
      const r = validResponse();
      (r.businessResults[0] as Record<string, unknown>)[key] = bad;
      expect(AdvanceTurnResponse.safeParse(r).success).toBe(false);
    }
  });

  it("rejects extra keys at every object level", () => {
    const top = { ...validResponse(), debug: true };
    expect(AdvanceTurnResponse.safeParse(top).success).toBe(false);
    const biz = validResponse();
    (biz.businessResults[0] as Record<string, unknown>).trace = [];
    expect(AdvanceTurnResponse.safeParse(biz).success).toBe(false);
  });

  it("rejects a status other than completed", () => {
    expect(AdvanceTurnResponse.safeParse({ ...validResponse(), status: "pending" }).success).toBe(false);
  });

  it("does not reconcile counts across fields (engine's job, #85)", () => {
    const r = validResponse();
    r.businessResults[0].visitors = 99;
    expect(AdvanceTurnResponse.safeParse(r).success).toBe(true);
  });
});

describe("ConsumerSummary", () => {
  const base = { assignedVisitors: 2, purchaseIntents: 1, fulfilledPurchases: 1, outcomesByReason: {} };

  it("allows a partial outcomesByReason map", () => {
    expect(ConsumerSummary.safeParse(base).success).toBe(true);
    expect(ConsumerSummary.safeParse({ ...base, outcomesByReason: { out_of_stock: 2 } }).success).toBe(true);
  });

  it("rejects an unknown reason key or a bad count", () => {
    expect(ConsumerSummary.safeParse({ ...base, outcomesByReason: { too_expensive: 1 } }).success).toBe(false);
    expect(ConsumerSummary.safeParse({ ...base, outcomesByReason: { bought: -1 } }).success).toBe(false);
    expect(ConsumerSummary.safeParse({ ...base, outcomesByReason: { bought: 1.5 } }).success).toBe(false);
  });
});
