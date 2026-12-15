/**
 * Formula explorer definitions (card #102). Each entry names a SPEC.md Section 4 formula,
 * shows its expression as plain text, lists sample inputs (MOCK DATA) and calls the
 * matching `packages/engine` function. This file only reads inputs, calls the engine and
 * formats the results: it does no money math of its own.
 */
import {
  BUSINESS_LOAN,
  BUSINESS_TEMPLATES,
  PERSONAL_LOAN,
  amortizationSchedule,
  bulkDiscountPercent,
  businessContributionCents,
  consumeFifo,
  crossesBelowZero,
  findTemplate,
  formatScore,
  freshStart,
  grossRevenueCents,
  inflateUnitCostCents,
  initialUnitCostCents,
  jarMonthlyInterestCents,
  lockedMaturityTurn,
  maxPriceCents,
  nextEpsilon,
  nextRelationship,
  overdraftFeeCents,
  physicalMonthlyBillCents,
  platformFeeCents,
  purchaseProbability,
  restockCost,
  salesTaxCents,
  scheduledPaymentCents,
  sourceBuyChanceMillionths,
  weekOfTurn,
  weeklyDebtInterestCents,
  type Entitlement,
  type JarType,
  type LoanTerms,
  type ShopperArchetype,
  type VisitReasonCode,
} from '../../../../../packages/engine/src/index.js';
import { formatCents } from '../format-cents';
import { formatBps, formatMillionthsPercent, formatProbability } from './display';

export type FormulaGroup = 'Wallet' | 'Business' | 'Savings' | 'Shoppers';
export const FORMULA_GROUPS: readonly FormulaGroup[] = ['Wallet', 'Business', 'Savings', 'Shoppers'];

export type InputSpec =
  | { id: string; label: string; kind: 'int'; value: number; hint?: string }
  | { id: string; label: string; kind: 'decimal'; value: string; hint?: string }
  | { id: string; label: string; kind: 'select'; value: string; options: { value: string; label: string }[] };

export type Values = Record<string, string>;

export interface FormulaResult {
  /** Label/value rows shown under the inputs. */
  rows: [string, string][];
  /** Optional extra table (for example a loan schedule). */
  table?: { headers: string[]; rows: string[][] };
}

export interface FormulaSpec {
  id: string;
  group: FormulaGroup;
  title: string;
  /** Plain-text expression from SPEC.md Section 4. */
  expression: string[];
  inputs: InputSpec[];
  /** Spec test vector shown under the card, if any. */
  vector?: string;
  compute(values: Values): FormulaResult;
}

/** Reads an integer input; anything else is passed on so the engine rejects it with its own message. */
const int = (v: Values, id: string): number => Number(v[id]);
const yesNo = (b: boolean): string => (b ? 'Yes' : 'No');

const ARCHETYPES: { value: ShopperArchetype; label: string }[] = [
  { value: 'bargain_hunter', label: 'Bargain Hunter' },
  { value: 'loyal_regular', label: 'Loyal Regular' },
  { value: 'premium_buyer', label: 'Premium Buyer' },
];
const archetypeLabel = (a: ShopperArchetype): string => ARCHETYPES.find((x) => x.value === a)!.label;

const BUSINESS_OPTIONS = BUSINESS_TEMPLATES.map((t) => ({ value: String(t.catalogId), label: t.name }));
const GOODS_OPTIONS = BUSINESS_TEMPLATES.filter((t) => t.packUnits !== null).map((t) => ({
  value: String(t.catalogId),
  label: t.name,
}));

const LOANS: Record<string, LoanTerms> = { personal: PERSONAL_LOAN, business: BUSINESS_LOAN };

const REASONS: { value: VisitReasonCode; label: string }[] = [
  { value: 'bought', label: 'bought' },
  { value: 'price_rejected', label: 'price_rejected' },
  { value: 'over_budget', label: 'over_budget' },
  { value: 'out_of_stock', label: 'out_of_stock' },
  { value: 'service_capacity_full', label: 'service_capacity_full' },
];

export const FORMULAS: readonly FormulaSpec[] = [
  // ---------------- Wallet ----------------
  {
    id: 'f2',
    group: 'Wallet',
    title: 'F2 · Overdraft fee',
    expression: [
      'crossing = balance_before >= 0 and balance_after < 0',
      'fee = $5 if crossing and last_fee_week != week(turn), else $0',
      'week(t) = ceil(t / 7)',
    ],
    inputs: [
      { id: 'before', label: 'Balance before debit (cents)', kind: 'int', value: 300 },
      { id: 'after', label: 'Balance after debit (cents)', kind: 'int', value: -200 },
      { id: 'turn', label: 'Turn', kind: 'int', value: 3 },
      { id: 'lastWeek', label: 'Week of last fee (blank = none)', kind: 'decimal', value: '' },
    ],
    compute(v) {
      const crossing = crossesBelowZero(int(v, 'before'), int(v, 'after'));
      const last = v.lastWeek.trim() === '' ? null : Number(v.lastWeek);
      const turn = int(v, 'turn');
      return {
        rows: [
          ['Crossed below zero?', yesNo(crossing)],
          ['Week of this turn', String(weekOfTurn(turn))],
          ['Overdraft fee', formatCents(overdraftFeeCents(crossing, last, turn))],
        ],
      };
    },
  },
  {
    id: 'f3',
    group: 'Wallet',
    title: 'F3 · Weekly debt interest',
    expression: ['on turns 7, 14, 21, ...: interest = round_to_cents(|negative balance| × 0.12 / 52)'],
    inputs: [
      { id: 'balance', label: 'End-of-turn balance (cents)', kind: 'int', value: -10000 },
      { id: 'turn', label: 'Turn', kind: 'int', value: 7 },
    ],
    vector: 'SPEC.md test vector: −$100.00 at turn 7 → $0.23.',
    compute(v) {
      return { rows: [['Interest charge', formatCents(weeklyDebtInterestCents(int(v, 'balance'), int(v, 'turn')))]] };
    },
  },
  {
    id: 'f4',
    group: 'Wallet',
    title: 'F4 · Fresh Start',
    expression: [
      'if wallet <= −$200 and uses_consumed < limit (Free 3, Premium 5):',
      '    credit = 0 − wallet; uses_consumed += 1',
    ],
    inputs: [
      { id: 'wallet', label: 'End-of-turn wallet (cents)', kind: 'int', value: -20300 },
      { id: 'used', label: 'Fresh Starts already used', kind: 'int', value: 0 },
      {
        id: 'plan',
        label: 'Account',
        kind: 'select',
        value: 'free',
        options: [
          { value: 'free', label: 'Free (3 uses)' },
          { value: 'premium', label: 'Premium (5 uses)' },
        ],
      },
    ],
    compute(v) {
      const r = freshStart(int(v, 'wallet'), int(v, 'used'), v.plan as Entitlement);
      return {
        rows: [
          ['Fresh Start credit', formatCents(r.creditCents)],
          ['Uses consumed after', String(r.usesConsumedAfter)],
          ['Notice', r.noUsesRemaining ? 'No Fresh Starts remaining' : '—'],
        ],
      };
    },
  },
  // ---------------- Business ----------------
  {
    id: 'f7',
    group: 'Business',
    title: 'F7 · Customer buy chance',
    expression: [
      'p_max = base_max × price_scale',
      'P = clamp(1 − (price / p_max)^2, 0, 1)',
      'Loyal Regular: P = min(1, P × 1.10)',
    ],
    inputs: [
      { id: 'business', label: 'Business', kind: 'select', value: '1', options: BUSINESS_OPTIONS },
      { id: 'price', label: 'Selling price (cents)', kind: 'int', value: 200 },
    ],
    vector: 'A.25 B2 lab: Sticker Shop at $2.00 → Bargain 0%, Loyal 33.6111%, Premium 75%.',
    compute(v) {
      const template = findTemplate(int(v, 'business'));
      const rows: string[][] = ARCHETYPES.map(({ value }) => {
        const pMax = maxPriceCents(value, template);
        return [
          archetypeLabel(value),
          formatCents(pMax),
          formatMillionthsPercent(sourceBuyChanceMillionths(int(v, 'price'), pMax, value)),
        ];
      });
      return { rows: [], table: { headers: ['Customer', 'Max price', 'Buy chance'], rows } };
    },
  },
  {
    id: 'f13',
    group: 'Business',
    title: 'F13 · F6/F14 · F15 · One day of sales',
    expression: [
      'gross = price × units_sold',
      'sales_tax = round(gross × 7%)',
      'platform_fee = round(gross × 8%) for online businesses',
      'COGS = FIFO cost of the units sold',
      'contribution = gross − sales_tax − COGS − platform_fee − rent/utilities',
    ],
    inputs: [
      { id: 'business', label: 'Business', kind: 'select', value: '1', options: BUSINESS_OPTIONS },
      { id: 'price', label: 'Selling price (cents)', kind: 'int', value: 200 },
      { id: 'units', label: 'Units or jobs sold', kind: 'int', value: 5 },
      { id: 'turn', label: 'Turn', kind: 'int', value: 30 },
    ],
    compute(v) {
      const template = findTemplate(int(v, 'business'));
      const units = int(v, 'units');
      const gross = grossRevenueCents(int(v, 'price'), [units]);
      const tax = salesTaxCents(gross);
      const fee = template.model === 'online' ? platformFeeCents(gross) : 0;
      const rent = physicalMonthlyBillCents(template.model, int(v, 'turn'));
      const unitCost = initialUnitCostCents(template);
      // Sample stock: one lot at the starting unit cost, big enough for the units sold.
      const cogs = template.packUnits === null ? 0 : consumeFifo([{ units, unitCostCents: unitCost }], units).cogsCents;
      const contribution = businessContributionCents({
        grossSalesCents: gross,
        salesTaxCents: tax,
        cogsCents: cogs,
        platformFeeCents: fee,
        rentUtilitiesCents: rent,
      });
      return {
        rows: [
          ['Gross sales', formatCents(gross)],
          ['Sales tax (7%)', formatCents(tax)],
          [`Platform fee (${template.model === 'online' ? '8%' : 'physical: none'})`, formatCents(fee)],
          ['Cost of goods sold (FIFO)', formatCents(cogs)],
          ['Rent and utilities (turns 30, 60, …)', formatCents(rent)],
          ['Business contribution', formatCents(contribution)],
        ],
      };
    },
  },
  {
    id: 'f15-restock',
    group: 'Business',
    title: 'F15 · Restock order',
    expression: [
      'unit_cost = default_price × cost_ratio (make 30%, resell 65%)',
      'bulk discount: 5% for 25–99 units, 10% for 100+',
      'debit = round(units × unit_cost × (1 − bulk) × (0.90 if Supplier Discount else 1.00))',
    ],
    inputs: [
      { id: 'business', label: 'Business', kind: 'select', value: '1', options: GOODS_OPTIONS },
      { id: 'units', label: 'Units ordered (whole packs)', kind: 'int', value: 30 },
      {
        id: 'supplier',
        label: 'Supplier Discount event',
        kind: 'select',
        value: 'no',
        options: [
          { value: 'no', label: 'Not active' },
          { value: 'yes', label: 'Active (−10%)' },
        ],
      },
    ],
    compute(v) {
      const template = findTemplate(int(v, 'business'));
      const units = int(v, 'units');
      const unitCost = initialUnitCostCents(template);
      const r = restockCost(units, unitCost, template.packUnits ?? 0, v.supplier === 'yes');
      return {
        rows: [
          ['Pack size', `${template.packUnits} units`],
          ['Unit cost', formatCents(unitCost)],
          ['Subtotal', formatCents(r.subtotalCents)],
          ['Bulk discount', `${bulkDiscountPercent(units)}%`],
          ['Wallet debit', formatCents(r.debitCents)],
        ],
      };
    },
  },
  {
    id: 'f15-inflation',
    group: 'Business',
    title: 'F15 · Month-end supply inflation',
    expression: [
      'change = CPI_current / CPI_previous − 1, clamped to [−2%, +2%]',
      'new_unit_cost = round(unit_cost × (1 + change))',
    ],
    inputs: [
      { id: 'cost', label: 'Unit cost (cents)', kind: 'int', value: 60 },
      { id: 'current', label: 'CPI this month (sample)', kind: 'decimal', value: '310.326' },
      { id: 'previous', label: 'CPI last month (sample)', kind: 'decimal', value: '309.685' },
    ],
    compute(v) {
      return {
        rows: [
          [
            'New unit cost',
            formatCents(inflateUnitCostCents(int(v, 'cost'), { current: v.current, previous: v.previous })),
          ],
        ],
      };
    },
  },
  // ---------------- Savings ----------------
  {
    id: 'f23',
    group: 'Savings',
    title: 'F23 · Loan payment and schedule',
    expression: [
      'r = APR / 12',
      'payment = round(principal × r / (1 − (1 + r)^−months))',
      'interest = round(opening_principal × r); last payment clears the balance to $0',
    ],
    inputs: [
      {
        id: 'loan',
        label: 'Loan',
        kind: 'select',
        value: 'personal',
        options: [
          { value: 'personal', label: 'Personal: $50, 12%, 6 months' },
          { value: 'business', label: 'Business: $100, 8%, 6 months' },
        ],
      },
    ],
    vector: 'SPEC.md: personal $8.63 a month; business $17.06 (month 1: $0.67 interest, $16.39 principal).',
    compute(v) {
      const terms = LOANS[v.loan];
      const rows = amortizationSchedule(terms).map((r) => [
        String(r.month),
        formatCents(r.openingPrincipalCents),
        formatCents(r.interestCents),
        formatCents(r.principalCents),
        formatCents(r.paymentCents),
        formatCents(r.closingPrincipalCents),
      ]);
      return {
        rows: [
          ['APR', formatBps(terms.aprBps)],
          ['Monthly payment', formatCents(scheduledPaymentCents(terms))],
        ],
        table: { headers: ['Month', 'Opening', 'Interest', 'Principal', 'Payment', 'Closing'], rows },
      };
    },
  },
  {
    id: 'f24',
    group: 'Savings',
    title: 'F24 · Savings jar interest',
    expression: [
      'interest = round(balance at start of the 30-turn period × APR / 12)',
      'Basic 1% (withdraw any time) · Locked 3% (each deposit locked 90 turns)',
    ],
    inputs: [
      { id: 'balance', label: 'Jar balance at period start (cents)', kind: 'int', value: 10000 },
      {
        id: 'jar',
        label: 'Jar',
        kind: 'select',
        value: 'basic',
        options: [
          { value: 'basic', label: 'Basic (1%)' },
          { value: 'locked', label: 'Locked (3%)' },
        ],
      },
      { id: 'depositTurn', label: 'Deposit turn (Locked)', kind: 'int', value: 5 },
    ],
    vector: 'SPEC.md: a $100 Basic jar earns $0.08.',
    compute(v) {
      const jar = v.jar as JarType;
      const interest = jarMonthlyInterestCents(int(v, 'balance'), jar);
      const rows: [string, string][] = [['Month-end interest', formatCents(interest)]];
      if (jar === 'locked') rows.push(['Deposit can be withdrawn from turn', String(lockedMaturityTurn(int(v, 'depositTurn')))]);
      return { rows };
    },
  },
  // ---------------- Shoppers ----------------
  {
    id: 'f26',
    group: 'Shoppers',
    title: 'F26 · F27 · Shopper buy chance and learning',
    expression: [
      'P_source = clamp(1 − (p / p_max)^2, 0, 1)',
      'P_price = P_source^(ε / 1.20) · M_type = 1.10 for Loyal · M_rel = 0.90 + 0.20 × R',
      'P_buy = clamp(P_price × M_type × M_rel, 0, 1)',
      'R_next = clamp(R ± 0.02); ε_next = one gradient step on P_buy, max ±5%, in [0.30, 3.00]',
    ],
    inputs: [
      { id: 'price', label: 'Price (cents)', kind: 'int', value: 120 },
      { id: 'pmax', label: 'p_max (cents)', kind: 'int', value: 240 },
      { id: 'archetype', label: 'Archetype', kind: 'select', value: 'loyal_regular', options: ARCHETYPES },
      { id: 'epsilon', label: 'ε (price sensitivity)', kind: 'decimal', value: '1.2' },
      { id: 'relationship', label: 'R (relationship)', kind: 'decimal', value: '0.5' },
      { id: 'reason', label: 'Visit outcome', kind: 'select', value: 'bought', options: REASONS },
    ],
    vector: 'F26 example: Loyal at $1.20 with p_max $2.40, ε 1.20, R 0.50 → P_buy 0.825.',
    compute(v) {
      const epsilon = Number(v.epsilon);
      const relationship = Number(v.relationship);
      const p = purchaseProbability({
        priceCents: int(v, 'price'),
        pMaxCents: int(v, 'pmax'),
        archetype: v.archetype as ShopperArchetype,
        epsilon,
        relationship,
      });
      const reason = v.reason as VisitReasonCode;
      return {
        rows: [
          ['P_source', formatProbability(p.pSource)],
          ['P_price', formatProbability(p.pPrice)],
          ['M_type × M_rel', `${p.mType.toFixed(2)} × ${p.mRelationship.toFixed(2)}`],
          ['P_buy', formatProbability(p.pBuy)],
          ['R next', formatScore(nextRelationship(relationship, reason))],
          ['ε next', formatScore(nextEpsilon(epsilon, reason, p))],
        ],
      };
    },
  },
];
