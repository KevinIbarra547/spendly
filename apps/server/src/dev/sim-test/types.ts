// Local copies of the SPEC.md A.22 shapes this dev page reads. TYPES ONLY, no logic.
// TODO(#9): import these from @spendly/contracts (TurnTraceResponse, TurnResultResponse) once the server is wired
// to the contracts package (root workspace card). Until then they must stay identical to A.22.

export type UUID = string;
export type MoneyCents = number;
export type LedgerTag =
  | "business_receipts" | "inventory_purchase" | "sales_tax" | "platform_fee" | "rent_utilities"
  | "personal_loan_proceeds" | "business_loan_proceeds" | "loan_principal" | "loan_interest"
  | "debt_interest" | "overdraft_fee" | "starting_cash" | "fresh_start_credit" | "savings_deposit"
  | "savings_withdrawal" | "business_slot_purchase" | "other_credits" | "other_debits";
export type ConsumerReasonCode =
  | "bought" | "price_rejected" | "over_budget" | "out_of_stock" | "service_capacity_full" | "business_closed";
export type CustomerArchetype = "bargain_hunter" | "loyal_regular" | "premium_buyer";

export type TurnTraceStepKey =
  | "player_actions_and_business_visitors"
  | "month_end_bills_and_interest"
  | "overdraft_fee"
  | "negative_balance_interest"
  | "fresh_start"
  | "money_report";
export type TraceValue = string | number | boolean | null;
export type TurnTraceLedgerPosting = { tag: LedgerTag; amountCents: MoneyCents; balanceAfterCents: MoneyCents; businessId: UUID | null };
export type TurnTraceStep = {
  stepNumber: 1 | 2 | 3 | 4 | 5 | 6;
  stepKey: TurnTraceStepKey;
  skipped: boolean;
  skipReason: string | null;
  formulaIds: string[];
  inputs: Record<string, TraceValue>;
  outputs: Record<string, TraceValue>;
  ledgerPostings: TurnTraceLedgerPosting[];
};
export type TurnTraceVisitor = {
  visitorIndex: number;
  archetype: CustomerArchetype;
  priceProbability: string;
  finalProbability: string;
  randomDraw: string;
  reasonCode: ConsumerReasonCode;
  units: number;
};
export type TurnTraceResponse = {
  turnId: UUID;
  turnNumber: number;
  simulationVersion: string;
  devOnly: true;
  walletStartCents: MoneyCents;
  walletEndCents: MoneyCents;
  steps: TurnTraceStep[];
  businesses: Array<{ businessId: UUID; visitors: TurnTraceVisitor[] }>;
};

/** The TurnResultResponse fields the Results view shows (A.22; consumerSummary/visitPlayback not shown here). */
export type SimTestBusinessResult = {
  businessId: UUID;
  visitors: number;
  unitsSoldOrJobs: number;
  grossRevenueCents: MoneyCents;
  salesTaxCents: MoneyCents;
  platformFeeCents: MoneyCents;
  eventId: string | null;
  why: string[];
};
export type SimTestTurnResult = {
  turnId: UUID;
  turnNumber: number;
  walletBalanceCents: MoneyCents;
  businessResults: SimTestBusinessResult[];
  firedEvent: { eventType: string; tier: string } | null;
  why: string[];
  completedAt: string;
};

/** What the page renders: one turn's trace plus, when the engine supplies it, its result. */
export type SimTestTurn = { trace: TurnTraceResponse; result: SimTestTurnResult | null };
