export type PillVariant = 'neutral' | 'mock' | 'success' | 'warning' | 'danger';

const BASE = 'inline-flex items-center gap-1 rounded-control border px-2 py-1 text-sm';

const CLASSES: Record<PillVariant, string> = {
  neutral: `${BASE} border-border text-text`,
  mock: `${BASE} border-dashed border-border text-muted`,
  success: `${BASE} border-success text-success`,
  warning: `${BASE} border-warning text-warning`,
  danger: `${BASE} border-danger text-danger`,
};

/**
 * Small label. The text always carries the meaning (A.18: never color alone).
 * The "mock" variant marks placeholder data and always ends with "(Mock)".
 */
export function createPill(text: string, variant: PillVariant = 'neutral'): HTMLSpanElement {
  const pill = document.createElement('span');
  pill.className = CLASSES[variant];
  pill.textContent = variant === 'mock' ? `${text} (Mock)` : text;
  return pill;
}
