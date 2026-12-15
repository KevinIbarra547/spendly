/**
 * Home screen (card #95, SPEC A.18 Home row): wallet, current turn, active business summary,
 * next month-end, alerts and navigation; actions: open an area, advance day (if allowed), open
 * the Coach. Reads a DashboardResponse (A.22). The browser never calculates money: every
 * amount is integer cents from the response, shown with formatCents.
 */
import { CalendarDays, ChartCandlestick, GraduationCap, Store, Wallet } from 'lucide';
import type { BusinessSummary, DashboardResponse } from '../mocks/dashboard';
import { createButton, createCard, createPill, createStatusPanel, formatCents, icon } from '../ui';

const MODEL_LABEL: Record<BusinessSummary['model'], string> = { online: 'Online', physical: 'Physical' };
const BASE_LABEL: Record<BusinessSummary['baseType'], string> = {
  make_goods: 'Make goods',
  resell: 'Resell',
  service: 'Service',
  big_build: 'Big build',
};

export interface HomeActions {
  openCoach: () => void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Big number + label, e.g. "$100.00 · Wallet". */
function stat(label: string, value: string, iconNode: Parameters<typeof icon>[0]): HTMLElement {
  const box = el('div', 'flex flex-col gap-1');
  const top = el('p', 'm-0 inline-flex items-center gap-2 text-muted');
  top.append(icon(iconNode), document.createTextNode(label));
  box.append(top, el('p', 'm-0 text-3xl font-bold', value));
  return box;
}

function businessCard(b: BusinessSummary): HTMLElement {
  const stock = b.jobCap === null ? `${b.inventoryUnits} in stock` : `Up to ${b.jobCap} jobs a day`;
  const list = el('dl', 'm-0 grid grid-cols-2 gap-x-4 gap-y-1 text-sm');
  for (const [term, value] of [
    ['Type', `${BASE_LABEL[b.baseType]} · ${MODEL_LABEL[b.model]}`],
    ['Price', formatCents(b.priceCents)],
    ['Stock', stock],
    ['Status', b.active ? 'Open' : 'Closed'],
  ]) {
    list.append(el('dt', 'text-muted', term), el('dd', 'm-0 font-semibold', value));
  }
  const card = createCard({ heading: b.name, headingLevel: 3, body: list });
  card.dataset.businessId = b.id;
  return card;
}

/** Renders the loaded Home screen into `container`. */
export function renderHome(container: HTMLElement, data: DashboardResponse, actions: HomeActions): void {
  const page = el('div', 'max-w-page mx-auto p-4 md:p-6 flex flex-col gap-6');
  const title = el('h2', 'sr-only', 'Home');
  title.id = 'view-home'; // the shell's Home section is labelled by this id
  page.append(title, createPill('Sample data', 'mock'));

  // Wallet + day. Paper portfolio is a separate card: SPEC keeps it apart from the wallet.
  const top = el('div', 'grid gap-4 md:grid-cols-2');
  const money = createCard({
    body: [
      stat('Wallet', formatCents(data.wallet.balanceCents), Wallet),
      stat('Day', String(data.currentTurn), CalendarDays),
    ],
  });
  money.querySelector('section > *')?.classList.add('mb-4');
  money.dataset.region = 'wallet';
  const paper = createCard({
    body: [
      stat('Paper portfolio (practice)', formatCents(data.paperPortfolio.totalValueCents), ChartCandlestick),
      el('p', 'm-0 mt-2 text-sm text-muted', 'Practice money for Stocks. It is separate from your wallet.'),
    ],
  });
  paper.dataset.region = 'paper-portfolio';
  top.append(money, paper);
  page.append(top);

  // Actions: advance day is not wired yet (engine), the Coach opens the real panel.
  const actionsRow = el('div', 'flex flex-wrap items-center gap-3');
  const advance = createButton({ label: 'Advance day', disabled: true });
  advance.setAttribute('aria-describedby', 'advance-note');
  const note = el('span', 'text-sm text-muted', 'Coming with the engine.');
  note.id = 'advance-note';
  actionsRow.append(advance, note, createButton({ label: 'Ask the AI Coach', variant: 'secondary', onClick: actions.openCoach }));
  page.append(actionsRow);

  // Active business summary.
  const businessesSection = el('section', 'flex flex-col gap-3');
  businessesSection.dataset.region = 'businesses';
  businessesSection.append(el('h3', 'm-0 text-xl', 'Your business'));
  const active = data.businesses.filter((b) => b.active);
  if (active.length === 0) {
    const go = document.createElement('a');
    go.href = '#business';
    go.textContent = 'Go to Business';
    go.className = 'font-semibold';
    businessesSection.append(
      createStatusPanel({ kind: 'empty', title: 'No business yet', message: 'Pick or create one to start selling.', action: go }),
    );
  } else {
    const grid = el('div', 'grid gap-4 md:grid-cols-2');
    grid.append(...active.map(businessCard));
    businessesSection.append(grid);
  }
  page.append(businessesSection);

  // Next month-end + alerts: A.18 wants them, but DashboardResponse has no fields yet (question on #95).
  const later = el('div', 'grid gap-4 md:grid-cols-2');
  for (const [heading, text, region] of [
    ['Next month-end', 'Coming soon: waiting for this to be added to the dashboard data.', 'month-end'],
    ['Alerts', 'Coming soon: waiting for this to be added to the dashboard data.', 'alerts'],
  ]) {
    const card = createCard({ heading, headingLevel: 3, body: text });
    card.dataset.region = region;
    later.append(card);
  }
  page.append(later);

  // Shortcuts to the other areas.
  const nav = el('nav', 'flex flex-wrap gap-3');
  nav.setAttribute('aria-label', 'Go to');
  for (const [href, label, node] of [
    ['#budget', 'Budget', Wallet],
    ['#business', 'Business', Store],
    ['#learn', 'Learn', GraduationCap],
    ['#stocks', 'Stocks', ChartCandlestick],
  ] as const) {
    const a = el('a', 'inline-flex items-center gap-2 min-h-control px-4 rounded-control border border-border bg-surface text-text no-underline hover:bg-canvas');
    a.href = href;
    a.append(icon(node), document.createTextNode(label));
    nav.append(a);
  }
  page.append(nav);

  container.replaceChildren(page);
}

/** Loading and error states (A.18) shown before/instead of the loaded screen. */
export function renderHomeStatus(
  container: HTMLElement,
  state: { kind: 'loading' } | { kind: 'error'; requestId?: string; onRetry: () => void },
): void {
  const page = el('div', 'max-w-page mx-auto p-4 md:p-6');
  page.append(
    state.kind === 'loading'
      ? createStatusPanel({ kind: 'loading', message: 'Loading your home screen…' })
      : createStatusPanel({ kind: 'error', message: 'Could not load your home screen.', onRetry: state.onRetry, requestId: state.requestId }),
  );
  container.replaceChildren(page);
}
