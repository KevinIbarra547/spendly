import { describe, expect, it } from "vitest";
import {
  PRACTICE_CASH_START_CENTS,
  StockTradeError,
  buyShares,
  holdingValueCents,
  isQuoteFresh,
  paperPortfolioValueCents,
  sellShares,
  type PaperAccount,
} from "../src/index.js";

const SHARE = 1_000_000; // micro-shares per share
const dollars = (d: number): number => d * 1_000_000; // micro-dollars
const fresh = (): PaperAccount => ({ cashCents: PRACTICE_CASH_START_CENTS, holding: { sharesMicros: 0, costBasisCents: 0 } });

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (err) {
    return err instanceof StockTradeError ? err.code : `other: ${(err as Error).name}`;
  }
  return undefined;
}

describe("A.25 S1 lab: track a paper portfolio", () => {
  it("buy 5 shares at $40.00 from $1,000.00, then the quote moves to $41.00", () => {
    expect(PRACTICE_CASH_START_CENTS).toBe(100_000);
    const { notionalCents, account } = buyShares(fresh(), 5 * SHARE, dollars(40));
    expect(notionalCents).toBe(20_000);
    expect(account.cashCents).toBe(80_000);
    expect(holdingValueCents(account.holding.sharesMicros, dollars(40))).toBe(20_000);
    expect(paperPortfolioValueCents(account.cashCents, [{ sharesMicros: account.holding.sharesMicros, priceMicros: dollars(40) }]))
      .toEqual({ holdingsCents: 20_000, portfolioCents: 100_000 });
    expect(paperPortfolioValueCents(account.cashCents, [{ sharesMicros: account.holding.sharesMicros, priceMicros: dollars(41) }]))
      .toEqual({ holdingsCents: 20_500, portfolioCents: 100_500 });
    expect(account.cashCents).toBe(80_000);
  });
});

describe("F10 trade cash", () => {
  // 0.333333 shares at $10.000001: exact notional = 333333 × 10000001 / 10^10 = 333.3333333… cents.
  it("a buy rounds the cost up and a sale rounds the proceeds down", () => {
    const bought = buyShares(fresh(), 333_333, 10_000_001);
    expect(bought.notionalCents).toBe(334);
    const sold = sellShares(bought.account, 333_333, 10_000_001);
    expect(sold.notionalCents).toBe(333);
    expect(sold.account.cashCents).toBe(PRACTICE_CASH_START_CENTS - 1);
  });

  it("an exact whole-cent notional is not changed by either rounding", () => {
    expect(buyShares(fresh(), SHARE, dollars(1)).notionalCents).toBe(100);
    const acct: PaperAccount = { cashCents: 0, holding: { sharesMicros: SHARE, costBasisCents: 100 } };
    expect(sellShares(acct, SHARE, dollars(1)).notionalCents).toBe(100);
  });

  it("rejects a notional below one cent, zero shares, too little cash or too few shares", () => {
    expect(codeOf(() => buyShares(fresh(), 1, dollars(1)))).toBe("TRADE_NOTIONAL_BELOW_MINIMUM");
    expect(codeOf(() => buyShares(fresh(), 10_000, 999_999))).toBe("TRADE_NOTIONAL_BELOW_MINIMUM"); // 0.9999 cents
    expect(codeOf(() => buyShares(fresh(), 10_000, dollars(1)))).toBeUndefined(); // exactly 1 cent
    expect(codeOf(() => buyShares(fresh(), 0, dollars(40)))).toBe("VALIDATION_FAILED");
    expect(codeOf(() => buyShares(fresh(), 26 * SHARE, dollars(40)))).toBe("INSUFFICIENT_PRACTICE_CASH");
    expect(codeOf(() => buyShares(fresh(), 25 * SHARE, dollars(40)))).toBeUndefined(); // exactly $1,000
    const acct: PaperAccount = { cashCents: 0, holding: { sharesMicros: 5 * SHARE, costBasisCents: 20_000 } };
    expect(codeOf(() => sellShares(acct, 5 * SHARE + 1, dollars(40)))).toBe("INSUFFICIENT_SHARES");
  });

  it("never touches a game wallet: inputs and outputs are only practice cash and holdings", () => {
    const { account } = buyShares(fresh(), 5 * SHARE, dollars(40));
    expect(Object.keys(account).sort()).toEqual(["cashCents", "holding"]);
  });
});

describe("A.6 average cost", () => {
  it("a buy adds its cost; a sell removes cost_basis × sold ÷ held, half-even", () => {
    let acct = buyShares(fresh(), 3 * SHARE, dollars(10)).account; // basis $30.00
    acct = buyShares(acct, 1 * SHARE, dollars(11)).account; // basis $41.00 for 4 shares
    expect(acct.holding).toEqual({ sharesMicros: 4 * SHARE, costBasisCents: 4100 });
    const after = sellShares(acct, 1 * SHARE, dollars(12)).account; // remove 4100 / 4 = 1025
    expect(after.holding).toEqual({ sharesMicros: 3 * SHARE, costBasisCents: 3075 });
  });

  it("rounds a half-cent removal to even", () => {
    // Sell 1 of 2 shares: basis 5 removes 2.5 → 2 (even), leaving 3; basis 7 removes 3.5 → 4 (even), leaving 3.
    const sell = (basis: number) =>
      sellShares({ cashCents: 0, holding: { sharesMicros: 2 * SHARE, costBasisCents: basis } }, SHARE, dollars(1)).account.holding
        .costBasisCents;
    expect(sell(5)).toBe(3);
    expect(sell(7)).toBe(3);
  });

  it("selling everything clears the cost basis", () => {
    const acct = buyShares(fresh(), 333_333, 10_000_001).account;
    expect(sellShares(acct, 333_333, 10_000_001).account.holding).toEqual({ sharesMicros: 0, costBasisCents: 0 });
  });
});

describe("F9 / F17 values", () => {
  it("holding value rounds half away from zero to cents", () => {
    expect(holdingValueCents(0, dollars(40))).toBe(0);
    expect(holdingValueCents(500_000, 1_000_001)).toBe(50); // 50.00005 cents
    expect(holdingValueCents(5_000, 1_000_000)).toBe(1); // 0.5 cent → 1
  });

  it("an empty portfolio equals practice cash", () => {
    expect(paperPortfolioValueCents(80_000, [])).toEqual({ holdingsCents: 0, portfolioCents: 80_000 });
  });

  it("sums several holdings", () => {
    expect(
      paperPortfolioValueCents(10_000, [
        { sharesMicros: 2 * SHARE, priceMicros: dollars(41) },
        { sharesMicros: 1_500_000, priceMicros: dollars(12) },
      ]),
    ).toEqual({ holdingsCents: 10_000, portfolioCents: 20_000 });
  });
});

describe("A.6 quote freshness", () => {
  const now = Date.UTC(2026, 11, 15, 12, 0, 0);
  it("allows quotes up to 10 minutes old, not older and not from the future", () => {
    expect(isQuoteFresh(now - 10 * 60 * 1000, now)).toBe(true);
    expect(isQuoteFresh(now - 10 * 60 * 1000 - 1, now)).toBe(false);
    expect(isQuoteFresh(now + 1, now)).toBe(false);
  });
});
