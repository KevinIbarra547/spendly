// F1. Wallet balance from the tagged ledger (SPEC.md Section 4).
//   W_(t+1) = W_t + SUM(credit entries) − SUM(debit entries)
// LedgerEntry.amount_cents is signed (A.11): a credit is positive, a debit is negative.
// A balance may go below zero; F1 does not block it (overdraft handling is F2, a separate card).
import { assertCents } from "../money/rounding.js";
import { isLedgerTag, type LedgerTag } from "./ledgerTag.js";

export interface LedgerEntryInput {
  tag: LedgerTag;
  /** Signed integer cents: credit > 0, debit < 0. */
  amountCents: number;
}

export interface AppliedLedgerEntry extends LedgerEntryInput {
  balanceAfterCents: number;
}

export interface LedgerApplication {
  startCents: number;
  creditsCents: number;
  /** Total debits as a positive number of cents. */
  debitsCents: number;
  endCents: number;
  entries: AppliedLedgerEntry[];
}

export function applyLedgerEntries(startCents: number, entries: readonly LedgerEntryInput[]): LedgerApplication {
  assertCents(startCents, "startCents");
  let balance = startCents;
  let credits = 0;
  let debits = 0;
  const applied: AppliedLedgerEntry[] = entries.map((entry, i) => {
    if (!isLedgerTag(entry.tag)) {
      throw new TypeError(`entries[${i}].tag is not a LedgerTag: ${JSON.stringify(entry.tag)}`);
    }
    assertCents(entry.amountCents, `entries[${i}].amountCents`);
    if (entry.amountCents >= 0) credits += entry.amountCents;
    else debits -= entry.amountCents;
    balance += entry.amountCents;
    assertCents(balance, `balance after entries[${i}]`);
    return { tag: entry.tag, amountCents: entry.amountCents, balanceAfterCents: balance };
  });
  return { startCents, creditsCents: credits, debitsCents: debits, endCents: startCents + credits - debits, entries: applied };
}
