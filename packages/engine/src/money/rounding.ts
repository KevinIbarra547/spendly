// D2 rounding helper (SPEC.md D2 and Section 4 "Rounding"):
// round half away from zero to the nearest cent, using exact integer math, never binary floating-point rounding.
// Every engine service that posts a money amount must use this helper.

/**
 * Rounds the exact fraction `numerator / denominator` (both in cents) to whole cents,
 * half away from zero. Inputs are integers (bigint or safe-integer numbers); the math is exact.
 */
export function roundRatioToCents(numerator: bigint | number, denominator: bigint | number): number {
  const n = toBigInt(numerator, "numerator");
  const d = toBigInt(denominator, "denominator");
  if (d === 0n) throw new RangeError("denominator must not be zero");

  const negative = (n < 0n) !== (d < 0n);
  const absN = n < 0n ? -n : n;
  const absD = d < 0n ? -d : d;

  let q = absN / absD; // floor of the absolute value
  const r = absN % absD;
  if (r * 2n >= absD) q += 1n; // a remainder of exactly one half rounds away from zero

  const result = negative ? -q : q;
  if (result > BigInt(Number.MAX_SAFE_INTEGER) || result < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new RangeError("rounded cents are outside the safe integer range");
  }
  return Number(result);
}

/**
 * Rounds a decimal amount of cents written as a string (for example "2.5" or "-0.5") to whole cents,
 * half away from zero. Parsing is exact: the string is never converted to a binary float.
 */
export function roundToCents(decimalCents: string): number {
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(decimalCents.trim());
  if (!match) throw new TypeError(`not a decimal number: ${JSON.stringify(decimalCents)}`);
  const [, sign, whole, frac = ""] = match;
  const numerator = BigInt(whole + frac) * (sign === "-" ? -1n : 1n);
  const denominator = 10n ** BigInt(frac.length);
  return roundRatioToCents(numerator, denominator);
}

function toBigInt(value: bigint | number, name: string): bigint {
  if (typeof value === "bigint") return value;
  if (!Number.isSafeInteger(value)) {
    throw new TypeError(`${name} must be an integer (bigint or safe integer), got ${String(value)}`);
  }
  return BigInt(value);
}
