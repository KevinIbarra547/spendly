/**
 * Display-only helpers for the Formula explorer. They turn engine results into text and
 * never round or change an amount. All money math stays in `packages/engine`.
 */

/** Integer millionths (A.25 convention) → percent text, e.g. 336111 → "33.6111%". */
export function formatMillionthsPercent(millionths: number): string {
  if (!Number.isSafeInteger(millionths) || millionths < 0) {
    throw new TypeError(`millionths must be a non-negative integer, got ${String(millionths)}`);
  }
  const whole = Math.trunc(millionths / 10000);
  const rest = String(millionths % 10000).padStart(4, '0');
  return `${whole}.${rest}%`;
}

/** A probability shown with a fixed number of digits (display only). */
export function formatProbability(p: number, digits = 6): string {
  return p.toFixed(digits);
}

/** Basis points → percent text, e.g. 1200 → "12%". */
export function formatBps(bps: number): string {
  return `${bps / 100}%`;
}
