// Money helpers. All money is integer cents (SPEC A.2 "single money-rounding helper").

/** round_half_away_to_cent for an exact rational num/den (den > 0). */
export function roundDiv(num: number, den: number): number {
  if (!Number.isInteger(num) || !Number.isInteger(den) || den <= 0) throw new Error("roundDiv needs integers, den > 0");
  const sign = num < 0 ? -1 : 1;
  const a = Math.abs(num);
  const q = Math.floor(a / den);
  const r = a - q * den;
  return sign * (2 * r >= den ? q + 1 : q);
}

/** Round a float amount of cents half away from zero (for values that are not exact rationals). */
export function roundCents(x: number): number {
  return Math.sign(x) * Math.round(Math.abs(x) + 1e-9);
}

/** cents × percent/100, rounded once (e.g. 7% sales tax, 8% platform fee). */
export const pct = (cents: number, percent: number): number => roundDiv(cents * percent, 100);

export const dollars = (c: number): string =>
  (c < 0 ? "-" : "") + "$" + (Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
