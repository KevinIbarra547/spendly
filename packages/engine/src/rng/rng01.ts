// Canonical deterministic randomness (SPEC Appendix A.14.1).
import { sha256 } from "./sha256.js";

const encoder = new TextEncoder();
const TWO_POW_53 = 2 ** 53;

export type RngPart = string | number;

/**
 * rng01(parts): SHA-256 over UTF-8 `parts.join("|")`, first 8 digest bytes as an unsigned
 * big-endian integer, shifted right 11 bits, divided by 2^53. Result is in [0, 1).
 */
export function rng01(parts: readonly RngPart[]): number {
  const digest = sha256(encoder.encode(parts.map(String).join("|")));
  const view = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
  const top53 = view.getBigUint64(0) >> 11n;
  return Number(top53) / TWO_POW_53;
}

/** A.14.1 selection rule over n sorted candidates: min(floor(u*n), n-1). */
export function selectIndex(u: number, n: number): number {
  if (!Number.isInteger(n) || n < 1) {
    throw new RangeError(`selectIndex needs at least one candidate, got n=${n}`);
  }
  return Math.min(Math.floor(u * n), n - 1);
}
