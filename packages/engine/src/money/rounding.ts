// D2 money precision (SPEC.md decision D2; Section 4 "A. Notation and conventions" → Rounding).
// Money is whole cents. Percentage math is done with exact decimal/rational arithmetic (BigInt),
// then rounded ONCE, half away from zero, to the nearest cent. No binary floating-point rounding.

/** Throws unless `value` is a safe integer number of cents. */
export function assertCents(value: number, name = "value"): void {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new TypeError(`${name} must be a safe integer number of cents, got ${String(value)}`);
  }
}

/** Rounds the exact fraction numerator/denominator half away from zero to an integer. */
export function roundRatioHalfAwayFromZero(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw new RangeError("denominator must not be zero");
  if (denominator < 0n) {
    numerator = -numerator;
    denominator = -denominator;
  }
  const negative = numerator < 0n;
  const abs = negative ? -numerator : numerator;
  // floor((2*abs + den) / (2*den)) == round-half-up of abs/den, exactly.
  const rounded = (2n * abs + denominator) / (2n * denominator);
  return negative ? -rounded : rounded;
}

const DECIMAL = /^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$|^([+-]?)\.(\d+)(?:e([+-]?\d+))?$/i;

/** Parses a decimal (string, finite number or bigint) into an exact fraction with a power-of-ten denominator. */
function toFraction(value: number | string | bigint): { num: bigint; den: bigint } {
  if (typeof value === "bigint") return { num: value, den: 1n };
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new TypeError(`cannot round a non-finite value: ${String(value)}`);
  }
  const text = typeof value === "number" ? String(value) : value.trim();
  const m = DECIMAL.exec(text);
  if (!m) throw new TypeError(`not a decimal number: ${JSON.stringify(text)}`);
  const sign = m[1] ?? m[5] ?? "";
  const intPart = m[2] ?? "0";
  const fracPart = m[3] ?? m[6] ?? "";
  const exp = Number(m[4] ?? m[7] ?? "0");
  let num = BigInt(intPart + fracPart);
  let scale = fracPart.length - exp; // value = num / 10^scale
  let den = 1n;
  if (scale > 0) den = 10n ** BigInt(scale);
  else if (scale < 0) num *= 10n ** BigInt(-scale);
  return { num: sign === "-" ? -num : num, den };
}

/** Parses a decimal string such as "310.326" into an exact fraction num/den (den > 0). */
export function parseDecimal(value: string): { num: bigint; den: bigint } {
  return toFraction(value);
}

/**
 * Rounds an amount expressed in cents (which may have a fractional part) to whole cents,
 * half away from zero: 0.5 → 1, −0.5 → −1, 2.5 → 3, 2.4999 → 2.
 * Numbers are read through their shortest decimal form (String(n)), never via Math.round.
 */
export function roundToCents(valueInCents: number | string | bigint): number {
  const { num, den } = toFraction(valueInCents);
  const cents = roundRatioHalfAwayFromZero(num, den);
  const result = Number(cents);
  if (!Number.isSafeInteger(result)) throw new RangeError("rounded cents exceed the safe integer range");
  return result;
}
