// F1. Wallet balance from the tagged ledger (SPEC.md Section 4, F1; A.22 "Double-entry versus player wallet ledger").
// W_(t+1) = W_t + SUM(credits) - SUM(debits). The player wallet ledger is signed: credits are positive amounts,
// debits are negative amounts, and the entries reconcile to the wallet balance.
// A balance may go below zero; F1 never blocks it. Every entry must carry a valid A.22 LedgerTag.

import { assertCents } from "../money/cents.js";
import { isLedgerTag, type LedgerTag } from "./ledgerTag.js";

export type LedgerPosting = {
  tag: LedgerTag;
  /** Signed integer cents: positive = credit, negative = debit. */
  amountCents: number;
};

export type AppliedLedgerPosting = LedgerPosting & { balanceAfterCents: number };

export type LedgerApplication = {
  startCents: number;
  endCents: number;
  entries: AppliedLedgerPosting[];
};

export function applyLedgerEntries(startCents: number, entries: readonly LedgerPosting[]): LedgerApplication {
  assertCents(startCents, "startCents");
  let balance = startCents;
  const applied: AppliedLedgerPosting[] = entries.map((entry, i) => {
    if (!isLedgerTag(entry.tag)) {
      throw new TypeError(`entries[${i}].tag is not an A.22 LedgerTag: ${JSON.stringify(entry.tag)}`);
    }
    assertCents(entry.amountCents, `entries[${i}].amountCents`);
    balance += entry.amountCents;
    assertCents(balance, `balance after entries[${i}]`);
    return { tag: entry.tag, amountCents: entry.amountCents, balanceAfterCents: balance };
  });
  return { startCents, endCents: balance, entries: applied };
}
