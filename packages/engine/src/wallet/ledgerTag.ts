// Canonical wallet ledger tags, copied exactly from SPEC.md Appendix A.22 `LedgerTag`.
// TODO: import from @spendly/contracts once packages/engine is wired into the root workspaces (needs Myles's CI card).

export const LEDGER_TAGS = [
  "business_receipts",
  "inventory_purchase",
  "sales_tax",
  "platform_fee",
  "rent_utilities",
  "personal_loan_proceeds",
  "business_loan_proceeds",
  "loan_principal",
  "loan_interest",
  "debt_interest",
  "overdraft_fee",
  "starting_cash",
  "fresh_start_credit",
  "savings_deposit",
  "savings_withdrawal",
  "business_slot_purchase",
  "other_credits",
  "other_debits",
] as const;

export type LedgerTag = (typeof LEDGER_TAGS)[number];

const TAG_SET: ReadonlySet<string> = new Set(LEDGER_TAGS);

export function isLedgerTag(value: unknown): value is LedgerTag {
  return typeof value === "string" && TAG_SET.has(value);
}
