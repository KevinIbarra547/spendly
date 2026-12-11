// TEST / MOCK DATA. Every number here is a made-up placeholder that only exercises the page layout.
// None of it is a game result, catalog price or spec value. Real data comes from the engine's trace
// (GET /dev/turns/{turnId}/trace) once the engine emits one. Decision 27 sign-off is still pending (#9 card).
import type { SimTestTurn } from "./types";

export const MOCK_LABEL = "TEST / MOCK DATA";
export const MOCK_TURN_ID = "00000000-0000-4000-8000-00000000d0c0";
const MOCK_BUSINESS_ID = "00000000-0000-4000-8000-00000000b001";

export const MOCK_TURN: SimTestTurn = {
  trace: {
    turnId: MOCK_TURN_ID,
    turnNumber: 1,
    simulationVersion: "mock",
    devOnly: true,
    walletStartCents: 10000,
    walletEndCents: 10372,
    steps: [
      {
        stepNumber: 1,
        stepKey: "player_actions_and_business_visitors",
        skipped: false,
        skipReason: null,
        formulaIds: ["F12", "F13", "F14", "F25", "F26"],
        inputs: { mockPriceCents: 200, mockInventoryUnits: 10, mockVisitorCount: 3 },
        outputs: { mockUnitsSold: 2, mockGrossRevenueCents: 400, mockSalesTaxCents: 28, mockPlatformFeeCents: 0 },
        ledgerPostings: [
          { tag: "business_receipts", amountCents: 400, balanceAfterCents: 10400, businessId: MOCK_BUSINESS_ID },
          { tag: "sales_tax", amountCents: -28, balanceAfterCents: 10372, businessId: MOCK_BUSINESS_ID },
        ],
      },
      { stepNumber: 2, stepKey: "month_end_bills_and_interest", skipped: true, skipReason: "MOCK: not a month-end turn", formulaIds: [], inputs: {}, outputs: {}, ledgerPostings: [] },
      { stepNumber: 3, stepKey: "overdraft_fee", skipped: true, skipReason: "MOCK: no below-zero crossing", formulaIds: [], inputs: {}, outputs: {}, ledgerPostings: [] },
      { stepNumber: 4, stepKey: "negative_balance_interest", skipped: true, skipReason: "MOCK: not a multiple of 7", formulaIds: [], inputs: {}, outputs: {}, ledgerPostings: [] },
      { stepNumber: 5, stepKey: "fresh_start", skipped: true, skipReason: "MOCK: wallet above the threshold", formulaIds: [], inputs: {}, outputs: {}, ledgerPostings: [] },
      { stepNumber: 6, stepKey: "money_report", skipped: true, skipReason: "MOCK: not a month-end turn", formulaIds: [], inputs: {}, outputs: {}, ledgerPostings: [] },
    ],
    businesses: [
      {
        businessId: MOCK_BUSINESS_ID,
        visitors: [
          { visitorIndex: 0, archetype: "bargain_hunter", priceProbability: "0.100000000", finalProbability: "0.100000000", randomDraw: "0.50000000000000000", reasonCode: "price_rejected", units: 0 },
          { visitorIndex: 1, archetype: "loyal_regular", priceProbability: "0.600000000", finalProbability: "0.600000000", randomDraw: "0.25000000000000000", reasonCode: "bought", units: 1 },
          { visitorIndex: 2, archetype: "premium_buyer", priceProbability: "0.900000000", finalProbability: "0.900000000", randomDraw: "0.75000000000000000", reasonCode: "bought", units: 1 },
        ],
      },
    ],
  },
  result: {
    turnId: MOCK_TURN_ID,
    turnNumber: 1,
    walletBalanceCents: 10372,
    businessResults: [
      {
        businessId: MOCK_BUSINESS_ID,
        visitors: 3,
        unitsSoldOrJobs: 2,
        grossRevenueCents: 400,
        salesTaxCents: 28,
        platformFeeCents: 0,
        eventId: null,
        why: ["MOCK: placeholder Why line 1 (real lines come from A.21 templates on the server)", "MOCK: placeholder Why line 2"],
      },
    ],
    firedEvent: null,
    why: ["MOCK: placeholder turn-level Why line"],
    completedAt: "2026-01-01T00:00:00.000Z",
  },
};
