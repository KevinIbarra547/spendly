// F20 month-end Money Report aggregates (SPEC.md Section 4, A.5). Numbers only; tip text belongs to the screens.
import { assertCents } from "../money/rounding.js";
import { isLedgerTag, type LedgerTag } from "../wallet/ledgerTag.js";
import type { LedgerEntryInput } from "../wallet/ledger.js";

/** Expense categories that can be the biggest drain, in the F20 tie-break order. */
export const DRAIN_CATEGORIES = [
  "inventory_purchase", // supplies
  "rent_utilities",
  "platform_fee",
  "sales_tax",
  "loan_interest",
  "debt_interest",
  "overdraft_fee",
] as const satisfies readonly LedgerTag[];
export type DrainCategory = (typeof DRAIN_CATEGORIES)[number];

const COST_OF_DEBT_TAGS: ReadonlySet<LedgerTag> = new Set(["loan_interest", "debt_interest", "overdraft_fee"]);

export interface BusinessContribution {
  businessId: string;
  catalogId: number;
  /** Creation time as an ISO-8601 UTC string; the second tie-break. */
  createdAt: string;
  contributionCents: number;
}

export interface MoneyReportAggregates {
  /** Sum of all wallet credits in the period (complete cash-flow view). */
  gainedCents: number;
  /** Sum of all wallet debits in the period, as a positive number. */
  spentCents: number;
  walletNetChangeCents: number;
  costOfDebtCents: number;
  /** Debits per drain category, as positive cents. */
  drainByCategory: Record<DrainCategory, number>;
  /** null when no eligible expense exists (show the general budgeting tip). */
  biggestDrain: DrainCategory | null;
  /** null when there is no business data ("No business earnings yet."). */
  topEarnerBusinessId: string | null;
}

export function moneyReportAggregates(
  entries: readonly LedgerEntryInput[],
  businesses: readonly BusinessContribution[] = [],
): MoneyReportAggregates {
  let gained = 0;
  let spent = 0;
  let costOfDebt = 0;
  const drain = Object.fromEntries(DRAIN_CATEGORIES.map((c) => [c, 0])) as Record<DrainCategory, number>;
  entries.forEach((e, i) => {
    if (!isLedgerTag(e.tag)) throw new TypeError(`entries[${i}].tag is not a LedgerTag: ${JSON.stringify(e.tag)}`);
    assertCents(e.amountCents, `entries[${i}].amountCents`);
    if (e.amountCents >= 0) {
      gained += e.amountCents;
      return;
    }
    const debit = -e.amountCents;
    spent += debit;
    if (COST_OF_DEBT_TAGS.has(e.tag)) costOfDebt += debit;
    if ((DRAIN_CATEGORIES as readonly string[]).includes(e.tag)) drain[e.tag as DrainCategory] += debit;
  });

  let biggestDrain: DrainCategory | null = null;
  for (const c of DRAIN_CATEGORIES) {
    if (drain[c] > 0 && (biggestDrain === null || drain[c] > drain[biggestDrain])) biggestDrain = c;
  }

  let top: BusinessContribution | null = null;
  for (const b of businesses) {
    assertCents(b.contributionCents, "contributionCents");
    if (
      top === null ||
      b.contributionCents > top.contributionCents ||
      (b.contributionCents === top.contributionCents &&
        (b.catalogId < top.catalogId || (b.catalogId === top.catalogId && b.createdAt < top.createdAt)))
    ) {
      top = b;
    }
  }

  return {
    gainedCents: gained,
    spentCents: spent,
    walletNetChangeCents: gained - spent,
    costOfDebtCents: costOfDebt,
    drainByCategory: drain,
    biggestDrain,
    topEarnerBusinessId: top?.businessId ?? null,
  };
}
