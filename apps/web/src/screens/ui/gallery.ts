/**
 * Dev-only gallery of the shared components (card #96), for review on both play paths.
 * Everything shown here is sample content; no real data and no network calls.
 */
import '../../styles.css';
import { Send } from 'lucide';
import {
  createButton,
  createCard,
  createPill,
  createRadioGroup,
  createStatusPanel,
  createTextField,
  formatCents,
  getRadioValue,
  setButtonBusy,
  setFieldError,
} from './index';

const root = document.getElementById('gallery-root')!;

function section(title: string, ...children: Node[]): HTMLElement {
  const s = document.createElement('section');
  s.className = 'flex flex-col gap-3';
  const h = document.createElement('h2');
  h.className = 'text-xl m-0';
  h.textContent = title;
  const row = document.createElement('div');
  row.className = 'flex flex-wrap items-start gap-3';
  row.append(...children);
  s.append(h, row);
  return s;
}

// Header: links back to the other pages + path toggle.
const header = document.createElement('header');
header.className = 'flex flex-wrap items-center gap-3 px-4 py-3 bg-surface border-b border-border';
header.innerHTML = `
  <h1 class="m-0 text-xl flex-1">UI components <span class="text-muted text-base font-normal">(dev only)</span></h1>
  <nav aria-label="Pages" class="flex flex-wrap gap-3 text-sm">
    <a href="/">Landing</a><a href="/app.html">App shell</a><a href="/world-dev.html">World</a><a href="/engine-dev.html">Wallet engine</a>
  </nav>`;
const pathToggle = createButton({
  label: 'Switch to Game path',
  variant: 'secondary',
  onClick: () => {
    const game = document.documentElement.dataset.path === 'game';
    if (game) delete document.documentElement.dataset.path;
    else document.documentElement.dataset.path = 'game';
    pathToggle.querySelector('[data-button-label]')!.textContent = game ? 'Switch to Game path' : 'Switch to Real-life path';
  },
});
header.append(pathToggle);

const main = document.createElement('main');
main.id = 'gallery';
main.className = 'max-w-page mx-auto p-4 md:p-6 flex flex-col gap-8';

// Buttons
const busyDemo = createButton({ label: 'Save (click me)', icon: Send });
busyDemo.addEventListener('click', () => {
  setButtonBusy(busyDemo, true);
  window.setTimeout(() => setButtonBusy(busyDemo, false), 1500);
});
main.append(
  section(
    'Button',
    createButton({ label: 'Primary' }),
    createButton({ label: 'Secondary', variant: 'secondary' }),
    createButton({ label: 'Ghost', variant: 'ghost' }),
    createButton({ label: 'Disabled', disabled: true }),
    busyDemo,
  ),
);

// Pills
main.append(
  section(
    'Pill',
    createPill('Neutral'),
    createPill('Wallet: $100.00', 'mock'),
    createPill('Saved', 'success'),
    createPill('Low stock', 'warning'),
    createPill('Overdrawn', 'danger'),
  ),
);

// Card
main.append(
  section(
    'Card',
    createCard({ heading: 'Sample card', body: 'Cards use the surface color, a 1px border and 12px corners.' }),
  ),
);

// Radio group
const picked = document.createElement('p');
picked.className = 'm-0 text-sm text-muted';
picked.textContent = 'Selected: (none)';
const radios = createRadioGroup({
  name: 'sample-goal',
  legend: 'What do you most want to do? (sample)',
  hint: 'Pick one. You can change it later.',
  options: [
    { value: 'manage_money', label: 'Manage my money', description: 'Budgets, bills and savings.' },
    { value: 'start_business', label: 'Start a business', description: 'Prices, stock and customers.' },
    { value: 'learn_investing', label: 'Learn investing', description: 'Practice with a paper portfolio.' },
  ],
  onChange: () => (picked.textContent = `Selected: ${getRadioValue(radios) ?? '(none)'}`),
});
const radioBox = document.createElement('div');
radioBox.className = 'flex flex-col gap-2 w-full max-w-md';
radioBox.append(radios, picked);
main.append(section('RadioGroup', radioBox));

// Text field
const field = createTextField({ id: 'sample-name', label: 'Business name (sample)', hint: '3 to 24 characters.' });
const toggleError = createButton({
  label: 'Toggle error',
  variant: 'ghost',
  onClick: () => {
    const hasError = field.querySelector('input')!.getAttribute('aria-invalid') === 'true';
    setFieldError(field, hasError ? null : 'Name must be 3 to 24 characters.');
  },
});
const fieldBox = document.createElement('div');
fieldBox.className = 'flex flex-col gap-2 w-full max-w-md';
fieldBox.append(field, toggleError);
main.append(section('TextField', fieldBox));

// Status panels
main.append(
  section(
    'StatusPanel',
    createStatusPanel({ kind: 'loading', message: 'Loading your dashboard…' }),
    createStatusPanel({ kind: 'empty', title: 'No business yet', message: 'Choose one to get started.' }),
    createStatusPanel({ kind: 'error', message: 'Could not load your wallet.', onRetry: () => {}, requestId: 'req_sample_123' }),
    createStatusPanel({ kind: 'success', message: 'Saved.' }),
  ),
);

// Money formatting (display only)
const money = [0, 5, 10000, -855].map((c) => createPill(`${c} cents → ${formatCents(c)}`));
main.append(section('formatCents (display only)', ...money));

root.append(header, main);
