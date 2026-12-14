/**
 * Display-only: formats signed integer cents (A.22 `MoneyCents`) as dollars, e.g. -855 -> "−$8.55".
 * Uses integer division and remainder only; it never rounds or changes an amount.
 * All money math stays in `packages/engine`.
 */
export function formatCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new TypeError(`cents must be a safe integer, got ${String(cents)}`);
  }
  const sign = cents < 0 ? '−' : '';
  const abs = Math.abs(cents);
  const dollars = Math.trunc(abs / 100);
  const rest = String(abs % 100).padStart(2, '0');
  return `${sign}$${dollars.toLocaleString('en-US')}.${rest}`;
}
