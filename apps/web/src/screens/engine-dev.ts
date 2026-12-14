/**
 * Entry for the dev-only wallet engine preview (`apps/web/engine-dev.html`).
 *
 * Shows the #19 engine functions from `packages/engine` working in the browser:
 * D2 rounding, F1 ledger balance and F3 weekly debt interest. All money math is done
 * by the engine; this file only builds the page and formats cents for display.
 * The sample ledger below is MOCK DATA for the preview, not a real player's wallet.
 */

import {
  applyLedgerEntries,
  roundToCents,
  weeklyDebtInterestCents,
  type LedgerEntryInput,
} from '../../../../packages/engine/src/index.js';

/** MOCK DATA: a sample day of postings (signed integer cents, A.22 LedgerTag values). */
const SAMPLE_START_CENTS = 10000;
const SAMPLE_LEDGER: LedgerEntryInput[] = [
  { tag: 'business_receipts', amountCents: 1500 },
  { tag: 'inventory_purchase', amountCents: -250 },
  { tag: 'sales_tax', amountCents: -105 },
  { tag: 'rent_utilities', amountCents: -12000 },
];

const ROUNDING_SAMPLES = ['0.5', '-0.5', '2.5', '-2.5', '2.4999', '1004.5'];

/** Display only: formats signed integer cents as dollars (integer ops, no rounding). */
function formatCents(cents: number): string {
  const sign = cents < 0 ? '−' : '';
  const abs = Math.abs(cents);
  const dollars = Math.trunc(abs / 100);
  const rest = String(abs % 100).padStart(2, '0');
  return `${sign}$${dollars.toLocaleString('en-US')}.${rest}`;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text?: string,
  style?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (style) node.style.cssText = style;
  return node;
}

const CARD = 'background:#fff;border:1px solid #dde3ec;border-radius:12px;padding:20px 24px;margin:0 0 20px;';
const CELL = 'text-align:left;padding:6px 10px;border-bottom:1px solid #eef1f6;font-variant-numeric:tabular-nums;';

function section(title: string, blurb: string): HTMLElement {
  const s = el('section', undefined, CARD);
  s.append(el('h2', title, 'margin:0 0 4px;font-size:20px;'));
  s.append(el('p', blurb, 'margin:0 0 16px;color:#596579;font-size:14px;'));
  return s;
}

function table(headers: string[], rows: string[][]): HTMLTableElement {
  const t = el('table', undefined, 'border-collapse:collapse;width:100%;font-size:14px;');
  const head = t.createTHead().insertRow();
  for (const h of headers) head.append(el('th', h, CELL + 'color:#596579;font-weight:600;'));
  const body = t.createTBody();
  for (const r of rows) {
    const tr = body.insertRow();
    for (const c of r) tr.append(el('td', c, CELL));
  }
  return t;
}

function mountLedger(root: HTMLElement): void {
  const s = section(
    'F1 · Wallet balance from the ledger (sample data)',
    'W(t+1) = W(t) + credits − debits. Each posting carries an A.22 LedgerTag; the balance may go below zero.',
  );
  const result = applyLedgerEntries(SAMPLE_START_CENTS, SAMPLE_LEDGER);
  s.append(
    table(
      ['Tag', 'Amount', 'Balance after'],
      [
        ['(start)', '', formatCents(result.startCents)],
        ...result.entries.map((e) => [e.tag, formatCents(e.amountCents), formatCents(e.balanceAfterCents)]),
      ],
    ),
  );
  s.append(
    el(
      'p',
      `Credits ${formatCents(result.creditsCents)} · Debits ${formatCents(result.debitsCents)} · End ${formatCents(result.endCents)}`,
      'margin:12px 0 0;font-weight:600;',
    ),
  );
  root.append(s);
}

function numberInput(id: string, value: string): HTMLInputElement {
  const input = el('input', undefined, 'padding:6px 8px;border:1px solid #c9d2df;border-radius:8px;font-size:14px;width:180px;');
  input.type = 'number';
  input.step = '1';
  input.id = id;
  input.value = value;
  return input;
}

function mountInterest(root: HTMLElement): void {
  const s = section(
    'F3 · Weekly debt interest',
    'On turns 7, 14, 21, …: round_to_cents(|negative balance| × 0.12 / 52). Zero on other turns or when the balance is not negative.',
  );
  const form = el('form', undefined, 'display:flex;gap:16px;flex-wrap:wrap;align-items:end;margin:0 0 12px;');
  const balance = numberInput('f3-balance', '-10000');
  const turn = numberInput('f3-turn', '7');
  turn.min = '1';
  for (const [label, input] of [
    ['End-of-turn balance (cents)', balance],
    ['Turn', turn],
  ] as const) {
    const l = el('label', undefined, 'display:flex;flex-direction:column;gap:4px;font-size:14px;');
    l.htmlFor = input.id;
    l.append(label, input);
    form.append(l);
  }
  const out = el('p', undefined, 'margin:0;font-weight:600;');
  out.setAttribute('aria-live', 'polite');
  const update = (): void => {
    try {
      const charge = weeklyDebtInterestCents(Number(balance.value), Number(turn.value));
      out.textContent = `Interest charge: ${formatCents(charge)} (posted as a debt_interest debit)`;
      out.style.color = '#172033';
    } catch (err) {
      out.textContent = `Engine rejected the input: ${(err as Error).message}`;
      out.style.color = '#b42318';
    }
  };
  form.addEventListener('input', update);
  form.addEventListener('submit', (e) => e.preventDefault());
  update();
  s.append(form, out);
  s.append(el('p', 'SPEC.md test vector: −$100.00 at turn 7 → $0.23.', 'margin:8px 0 0;color:#596579;font-size:13px;'));
  root.append(s);
}

function mountRounding(root: HTMLElement): void {
  const s = section('D2 · Rounding to cents', 'Half away from zero, exact decimal math (never binary float rounding).');
  s.append(table(['Input (cents)', 'Rounded'], ROUNDING_SAMPLES.map((v) => [v, String(roundToCents(v))])));
  root.append(s);
}

const root = document.getElementById('engine-dev-root');
if (root) {
  root.append(el('h1', 'Wallet engine preview', 'font-size:28px;margin:0 0 20px;'));
  mountLedger(root);
  mountInterest(root);
  mountRounding(root);
}
