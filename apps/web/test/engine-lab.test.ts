// @vitest-environment happy-dom
// Formula explorer on the dev engine page (card #102). Every number comes from packages/engine.
import { beforeEach, describe, expect, it } from 'vitest';

import { formatMillionthsPercent } from '../src/screens/engine-lab/display';
import { FORMULAS, FORMULA_GROUPS } from '../src/screens/engine-lab/formulas';
import { mountFormulaExplorer } from '../src/screens/engine-lab/explorer';

function rowValue(root: HTMLElement, formulaId: string, label: string): string | undefined {
  const result = root.querySelector<HTMLElement>(`[data-result="${formulaId}"]`)!;
  const terms = [...result.querySelectorAll('dt')];
  return terms.find((dt) => dt.textContent === label)?.nextElementSibling?.textContent ?? undefined;
}

function setInput(root: HTMLElement, id: string, value: string): void {
  const control = root.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)!;
  control.value = value;
  control.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('Formula explorer', () => {
  let root: HTMLElement;
  beforeEach(() => {
    document.body.replaceChildren();
    delete document.documentElement.dataset.path;
    root = document.createElement('main');
    document.body.append(root);
    mountFormulaExplorer(root);
  });

  it('renders every group and one card per formula', () => {
    for (const group of FORMULA_GROUPS) {
      expect(root.querySelector(`#lab-group-${group.toLowerCase()}`)).not.toBeNull();
    }
    for (const f of FORMULAS) expect(root.querySelector(`#lab-${f.id}`)).not.toBeNull();
  });

  it('labels the inputs as sample (mock) data', () => {
    expect(root.textContent).toContain('Sample inputs (Mock)');
  });

  it('shows the F3 spec vector with the default inputs: −$100 at turn 7 → $0.23', () => {
    expect(rowValue(root, 'f3', 'Interest charge')).toBe('$0.23');
  });

  it('shows the F23 spec vector with the default inputs: $50 at 12% for 6 months → $8.63', () => {
    expect(rowValue(root, 'f23', 'Monthly payment')).toBe('$8.63');
    setInput(root, 'lab-f23-loan', 'business');
    expect(rowValue(root, 'f23', 'Monthly payment')).toBe('$17.06');
    const firstRow = root.querySelector('#lab-f23 tbody tr')!;
    expect([...firstRow.children].map((c) => c.textContent)).toEqual(['1', '$100.00', '$0.67', '$16.39', '$17.06', '$83.61']);
  });

  it('shows the A.25 B2 buy chances for Sticker Shop at $2.00', () => {
    const cells = [...root.querySelectorAll('#lab-f7 tbody tr')].map((tr) => tr.lastElementChild?.textContent);
    expect(cells).toEqual(['0.0000%', '33.6111%', '75.0000%']);
  });

  it('updates the result when an input changes', () => {
    setInput(root, 'lab-f3-balance', '-20000');
    expect(rowValue(root, 'f3', 'Interest charge')).toBe('$0.46');
    setInput(root, 'lab-f3-turn', '8');
    expect(rowValue(root, 'f3', 'Interest charge')).toBe('$0.00');
  });

  it('shows the engine error instead of crashing on bad input', () => {
    setInput(root, 'lab-f3-turn', '0');
    const result = root.querySelector('[data-result="f3"]')!;
    expect(result.textContent).toContain('Engine rejected the input');
    setInput(root, 'lab-f15-restock-units', '15');
    expect(root.querySelector('[data-result="f15-restock"]')!.textContent).toContain('whole packs');
  });

  it('matches the F26 worked example and F24 jar vector', () => {
    expect(rowValue(root, 'f26', 'P_buy')).toBe('0.825000');
    expect(rowValue(root, 'f24', 'Month-end interest')).toBe('$0.08');
  });

  it('switches between the Real-life and Game looks', () => {
    root.querySelector<HTMLButtonElement>('button[data-look="game"]')!.click();
    expect(document.documentElement.dataset.path).toBe('game');
    root.querySelector<HTMLButtonElement>('button[data-look="real-life"]')!.click();
    expect(document.documentElement.dataset.path).toBeUndefined();
  });
});

describe('formatMillionthsPercent (display only)', () => {
  it.each([
    [0, '0.0000%'],
    [336111, '33.6111%'],
    [750000, '75.0000%'],
    [1000000, '100.0000%'],
  ])('%i → %s', (m, text) => {
    expect(formatMillionthsPercent(m)).toBe(text);
  });
});
