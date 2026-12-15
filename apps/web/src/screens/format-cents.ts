/**
 * Display-only: formats signed integer cents (A.22 `MoneyCents`) as US dollars, e.g. -855 -> "-$8.55".
 * Uses `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })` exactly as SPEC A.18
 * requires (decision recorded on #96). It never changes an amount: dividing a safe integer by 100
 * and showing 2 decimals is exact for any value this game can hold. All money math stays in
 * `packages/engine`.
 */
const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function formatCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new TypeError(`cents must be a safe integer, got ${String(cents)}`);
  }
  return USD.format(cents / 100);
}
