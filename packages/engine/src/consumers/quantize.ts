// A.11: epsilon and relationship_score are NUMERIC(12,9), rounded to 9 decimal places with
// decimal ROUND_HALF_EVEN after each learning update. This rounds the exact binary value of the
// double (like Python Decimal(x).quantize(Decimal("1e-9"), ROUND_HALF_EVEN)), then returns the
// nearest double to that 9-place decimal.

const SCALE = 1_000_000_000n;

function exactParts(x: number): { mantissa: bigint; exponent: number } {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  const bits = view.getBigUint64(0);
  const biased = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & 0xfffffffffffffn;
  if (biased === 0) return { mantissa: fraction, exponent: -1074 };
  return { mantissa: fraction | (1n << 52n), exponent: biased - 1075 };
}

function roundHalfEven(num: bigint, den: bigint): bigint {
  const q = num / den;
  const r = num % den;
  const twice = 2n * r;
  if (twice > den || (twice === den && q % 2n === 1n)) return q + 1n;
  return q;
}

/** Integer count of 1e-9 units, half-even. Only for finite values >= 0. */
function nanoUnits(x: number): bigint {
  if (!Number.isFinite(x) || x < 0) throw new RangeError(`expected a finite non-negative number, got ${x}`);
  const { mantissa, exponent } = exactParts(x);
  if (exponent >= 0) return mantissa * (1n << BigInt(exponent)) * SCALE;
  return roundHalfEven(mantissa * SCALE, 1n << BigInt(-exponent));
}

/** Round a non-negative score to 9 decimal places, half-even. */
export function quantizeScore(x: number): number {
  return Number(nanoUnits(x)) / 1e9;
}

/** The NUMERIC(12,9) decimal string for a non-negative score, e.g. "1.200000000". */
export function formatScore(x: number): string {
  const units = nanoUnits(x);
  const whole = units / SCALE;
  const frac = (units % SCALE).toString().padStart(9, "0");
  return `${whole}.${frac}`;
}
