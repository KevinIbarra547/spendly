/**
 * Formula explorer section for the dev-only engine page (card #102).
 * Builds one card per formula in `formulas.ts`, grouped Wallet / Business / Savings / Shoppers.
 * Every result comes from `packages/engine`; this file only builds the DOM.
 * Inputs are sample values (MOCK DATA) and nothing is saved or sent anywhere.
 */
import { createCard, createPill, createTextField } from '../ui';
import { FORMULAS, FORMULA_GROUPS, type FormulaSpec, type InputSpec, type Values } from './formulas';

const CONTROL =
  'min-h-control rounded-control border border-border bg-surface text-text px-3 font-sans text-base';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function inputField(formulaId: string, spec: InputSpec): HTMLElement {
  const id = `lab-${formulaId}-${spec.id}`;
  if (spec.kind === 'select') {
    const wrapper = el('div', 'flex flex-col gap-1');
    const label = el('label', 'font-semibold text-text', spec.label);
    label.htmlFor = id;
    const select = el('select', CONTROL);
    select.id = id;
    select.name = spec.id;
    for (const o of spec.options) {
      const option = el('option', undefined, o.label);
      option.value = o.value;
      select.append(option);
    }
    select.value = spec.value;
    wrapper.append(label, select);
    return wrapper;
  }
  const field = createTextField({
    id,
    label: spec.label,
    type: spec.kind === 'int' ? 'number' : 'text',
    value: String(spec.value),
    hint: spec.hint,
  });
  const input = field.querySelector('input')!;
  input.name = spec.id;
  if (spec.kind === 'decimal') input.inputMode = 'decimal';
  return field;
}

function readValues(form: HTMLFormElement, formula: FormulaSpec): Values {
  const values: Values = {};
  for (const spec of formula.inputs) {
    const control = form.elements.namedItem(spec.id) as HTMLInputElement | HTMLSelectElement | null;
    values[spec.id] = control?.value ?? '';
  }
  return values;
}

function renderTable(headers: string[], rows: string[][]): HTMLTableElement {
  const table = el('table', 'w-full text-sm border-collapse mt-3');
  const head = table.createTHead().insertRow();
  for (const h of headers) head.append(el('th', 'text-left text-muted font-semibold px-2 py-1 border-b border-border', h));
  const body = table.createTBody();
  for (const r of rows) {
    const tr = body.insertRow();
    for (const c of r) tr.append(el('td', 'px-2 py-1 border-b border-border tabular-nums', c));
  }
  return table;
}

/** One formula card: expression, inputs and live results. */
export function createFormulaCard(formula: FormulaSpec): HTMLElement {
  const expression = el('pre', 'm-0 mb-4 p-3 rounded-control border border-border bg-canvas text-sm whitespace-pre-wrap font-mono');
  expression.textContent = formula.expression.join('\n');

  const form = el('form', 'grid gap-3 sm:grid-cols-2 mb-4');
  form.noValidate = true;
  for (const spec of formula.inputs) form.append(inputField(formula.id, spec));

  const output = el('div');
  output.setAttribute('aria-live', 'polite');
  output.dataset.result = formula.id;

  const update = (): void => {
    output.replaceChildren();
    try {
      const result = formula.compute(readValues(form, formula));
      if (result.rows.length > 0) {
        const list = el('dl', 'grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 m-0');
        for (const [label, value] of result.rows) {
          list.append(el('dt', 'text-muted', label), el('dd', 'm-0 font-semibold tabular-nums', value));
        }
        output.append(list);
      }
      if (result.table) output.append(renderTable(result.table.headers, result.table.rows));
    } catch (err) {
      output.append(el('p', 'm-0 text-danger font-semibold', `Engine rejected the input: ${(err as Error).message}`));
    }
  };
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', (e) => e.preventDefault());
  update();

  const body: Node[] = [expression, form, output];
  if (formula.vector) body.push(el('p', 'mt-3 mb-0 text-sm text-muted', formula.vector));
  const card = createCard({ heading: formula.title, headingLevel: 3, body });
  card.id = `lab-${formula.id}`;
  card.classList.add('mb-5');
  return card;
}

function themeSwitch(): HTMLElement {
  const wrapper = el('div', 'flex items-center gap-2 text-sm');
  wrapper.append(el('span', 'text-muted', 'Look:'));
  for (const [path, label] of [
    ['real-life', 'Real-life (light)'],
    ['game', 'Game (dark)'],
  ] as const) {
    const button = el(
      'button',
      'rounded-control border border-border bg-surface text-text px-3 py-1 aria-pressed:border-primary aria-pressed:font-semibold aria-pressed:text-primary',
      label,
    );
    button.type = 'button';
    button.dataset.look = path;
    button.setAttribute('aria-pressed', String(path === 'real-life'));
    button.addEventListener('click', () => {
      if (path === 'game') document.documentElement.dataset.path = 'game';
      else delete document.documentElement.dataset.path;
      wrapper.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    });
    wrapper.append(button);
  }
  return wrapper;
}

/** Mounts the whole Formula explorer into `root`. */
export function mountFormulaExplorer(root: HTMLElement): void {
  const section = el('section', 'mt-10');
  section.id = 'formula-explorer';
  section.setAttribute('aria-labelledby', 'formula-explorer-title');

  const header = el('div', 'flex flex-wrap items-center justify-between gap-3 mb-2');
  const title = el('h2', 'text-2xl m-0', 'Formula explorer');
  title.id = 'formula-explorer-title';
  header.append(title, themeSwitch());

  const intro = el(
    'p',
    'm-0 mb-4 text-muted text-sm',
    'Each card shows a SPEC.md Section 4 formula, sample inputs you can change, and the result computed by packages/engine. ',
  );
  intro.append(createPill('Sample inputs', 'mock'));

  const nav = el('nav', 'flex flex-wrap gap-2 mb-6');
  nav.setAttribute('aria-label', 'Formula groups');
  for (const group of FORMULA_GROUPS) {
    const link = el('a', 'rounded-control border border-border bg-surface text-primary px-3 py-1 text-sm', group);
    link.href = `#lab-group-${group.toLowerCase()}`;
    nav.append(link);
  }

  section.append(header, intro, nav);
  for (const group of FORMULA_GROUPS) {
    const groupSection = el('section');
    groupSection.id = `lab-group-${group.toLowerCase()}`;
    groupSection.append(el('h2', 'text-xl mt-6 mb-3', group));
    for (const formula of FORMULAS.filter((f) => f.group === group)) groupSection.append(createFormulaCard(formula));
    section.append(groupSection);
  }
  root.append(section);
}
