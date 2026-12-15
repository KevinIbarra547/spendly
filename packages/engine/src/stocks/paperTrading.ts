// F9 holding value, F10 paper-trading cash, F17 portfolio value and A.6 average cost (SPEC.md Section 4, A.6).
// Shares are integer micro-shares (6 decimal places) and quote prices integer micro-dollars (A.11 StockHolding,
// StockQuote). Money is integer cents. The game wallet is never an input or output: paper trading is isolated.
// Out of scope: quote generation (A.6 five-minute ticks), idempotency and persistence.
import { assertCents, roundRatioHalfAwayFromZero } from "../money/rounding.js";

/** micro-shares × micro-dollars → cents: 10^6 × 10^6 / 10^2. */
const NOTIONAL_DEN = 10_000_000_000n;
/** A trade needs a quote no older than 10 minutes (A.6). */
export const QUOTE_FRESHNESS_LIMIT_MS = 10 * 60 * 1000;
/** Practice cash granted once when Stocks unlocks (A.6). */
export const PRACTICE_CASH_START_CENTS = 100_000;

export type StockTradeErrorCode =
  | "TRADE_NOTIONAL_BELOW_MINIMUM"
  | "INSUFFICIENT_PRACTICE_CASH"
  | "INSUFFICIENT_SHARES"
  | "VALIDATION_FAILED";

/** A rejected trade. `code` uses the A.22 error-code names. */
export class StockTradeError extends Error {
  constructor(public readonly code: StockTradeErrorCode, message: string) {
    super(message);
    this.name = "StockTradeError";
  }
}

function assertMicros(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, got ${String(value)}`);
  }
}

function ceilDiv(num: bigint, den: bigint): bigint {
  return (num + den - 1n) / den;
}

function roundHalfEven(num: bigint, den: bigint): bigint {
  const q = num / den;
  const twice = 2n * (num % den);
  if (twice > den || (twice === den && q % 2n === 1n)) return q + 1n;
  return q;
}

/** Exact notional in cents as a fraction: shares_micros × price_micros / 10^10. */
function notionalNumerator(sharesMicros: number, priceMicros: number): bigint {
  assertMicros("sharesMicros", sharesMicros);
  assertMicros("priceMicros", priceMicros);
  if (sharesMicros === 0) throw new StockTradeError("VALIDATION_FAILED", "a trade needs more than zero shares");
  const num = BigInt(sharesMicros) * BigInt(priceMicros);
  if (num < NOTIONAL_DEN) {
    throw new StockTradeError("TRADE_NOTIONAL_BELOW_MINIMUM", "the trade is worth less than one cent");
  }
  return num;
}

export interface Holding {
  sharesMicros: number;
  costBasisCents: number;
}

export interface PaperAccount {
  cashCents: number;
  holding: Holding;
}

export interface TradeResult {
  /** Purchase cost (buy) or sale proceeds (sell), in cents. */
  notionalCents: number;
  account: PaperAccount;
}

/** F10 buy: cost = ceil(exact notional); reject when cost exceeds practice cash. */
export function buyShares(account: PaperAccount, sharesMicros: number, priceMicros: number): TradeResult {
  assertCents(account.cashCents, "cashCents");
  const cost = Number(ceilDiv(notionalNumerator(sharesMicros, priceMicros), NOTIONAL_DEN));
  if (cost > account.cashCents) {
    throw new StockTradeError("INSUFFICIENT_PRACTICE_CASH", "the buy costs more than the practice cash");
  }
  return {
    notionalCents: cost,
    account: {
      cashCents: account.cashCents - cost,
      holding: {
        sharesMicros: account.holding.sharesMicros + sharesMicros,
        costBasisCents: account.holding.costBasisCents + cost,
      },
    },
  };
}

/**
 * F10 sell: proceeds = floor(exact notional); reject when selling more than held.
 * A.6 average cost: remove cost_basis × sold ÷ held, rounded half-even to cents.
 */
export function sellShares(account: PaperAccount, sharesMicros: number, priceMicros: number): TradeResult {
  assertCents(account.cashCents, "cashCents");
  assertMicros("holding.sharesMicros", account.holding.sharesMicros);
  assertCents(account.holding.costBasisCents, "costBasisCents");
  if (sharesMicros > account.holding.sharesMicros) {
    throw new StockTradeError("INSUFFICIENT_SHARES", "the sale is larger than the holding");
  }
  const proceeds = Number(notionalNumerator(sharesMicros, priceMicros) / NOTIONAL_DEN);
  const held = BigInt(account.holding.sharesMicros);
  const removed = Number(roundHalfEven(BigInt(account.holding.costBasisCents) * BigInt(sharesMicros), held));
  return {
    notionalCents: proceeds,
    account: {
      cashCents: account.cashCents + proceeds,
      holding: {
        sharesMicros: account.holding.sharesMicros - sharesMicros,
        costBasisCents: account.holding.costBasisCents - removed,
      },
    },
  };
}

/** F9: holding value = shares × latest price, rounded to cents (D2, half away from zero). */
export function holdingValueCents(sharesMicros: number, priceMicros: number): number {
  assertMicros("sharesMicros", sharesMicros);
  assertMicros("priceMicros", priceMicros);
  return Number(roundRatioHalfAwayFromZero(BigInt(sharesMicros) * BigInt(priceMicros), NOTIONAL_DEN));
}

/** F17: paper portfolio = practice cash + sum of holding values. Never part of the game wallet. */
export function paperPortfolioValueCents(
  cashCents: number,
  holdings: readonly { sharesMicros: number; priceMicros: number }[],
): { holdingsCents: number; portfolioCents: number } {
  assertCents(cashCents, "cashCents");
  const holdingsCents = holdings.reduce((sum, h) => sum + holdingValueCents(h.sharesMicros, h.priceMicros), 0);
  return { holdingsCents, portfolioCents: cashCents + holdingsCents };
}

/** A.6: a quote can be traded on only when it is no older than 10 minutes (and not from the future). */
export function isQuoteFresh(quoteAtMs: number, nowMs: number): boolean {
  if (!Number.isFinite(quoteAtMs) || !Number.isFinite(nowMs)) throw new RangeError("timestamps must be finite");
  const age = nowMs - quoteAtMs;
  return age >= 0 && age <= QUOTE_FRESHNESS_LIMIT_MS;
}
