/**
 * Lesson 0 (card #94, SPEC A.7 / O3 / A.18): exactly three fixed screens, no quiz.
 * It completes only when the player presses "Finish introduction" on the last screen.
 * The $100 starting cash is granted by the server (D19/F22); this screen only shows the
 * amount from the (mock) response, formatted from integer cents. It never adds money.
 */
import {
  completeLessonZero,
  MOCK_CONTENT_VERSION,
  startLessonZero,
  type LessonZeroStartResponse,
} from '../mocks/lesson-zero';
import { createButton, createCard, createPill, createStatusPanel, formatCents, setButtonBusy } from '../ui';

interface LessonScreen {
  title: string;
  paragraphs: string[];
}

/** Player-facing copy. Only facts SPEC states: play money, 1 turn = 1 day (C2), same rules on both paths. */
export const LESSON_ZERO_SCREENS: readonly LessonScreen[] = [
  {
    title: 'Your wallet and your days',
    paragraphs: [
      'Your wallet holds the play money you earn and spend. Nothing in Spendly uses real money.',
      'The game moves one turn at a time, and each turn is one day. When you finish a day, you see what happened and why.',
    ],
  },
  {
    title: 'Your business and your look',
    paragraphs: [
      'You run a small business: you set the price, keep it stocked, and customers decide whether to buy.',
      'You already picked Game path or Real-life path. They look different, but the rules and the numbers are exactly the same.',
    ],
  },
  {
    title: "You're ready",
    paragraphs: [
      'That is everything you need to start. When you finish this introduction, you get your starting cash so you can open your business.',
    ],
  },
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Mounts Lesson 0 into `container`. `onDone` runs when the player continues after finishing.
 * Returns nothing; all state lives in this closure.
 */
export function mountLessonZero(container: HTMLElement, onDone?: () => void): void {
  let index = 0;
  let finished = false;
  let started: Promise<LessonZeroStartResponse> | null = null;

  // Opening Lesson 0 asks for a completion token (A.22). MOCK: no network.
  started = startLessonZero({ contentVersion: MOCK_CONTENT_VERSION });

  function frame(stepText: string, heading: string, ...content: Node[]): void {
    const wrapper = el('div', 'flex flex-col gap-5');
    const top = el('div', 'flex flex-wrap items-center gap-2');
    top.append(createPill('Lesson 0'), el('span', 'text-sm text-muted', stepText));
    const h = el('h1', 'text-2xl m-0 outline-none', heading);
    h.tabIndex = -1;
    wrapper.append(top, h, ...content);
    container.replaceChildren(wrapper);
    h.focus();
  }

  function row(...nodes: HTMLElement[]): HTMLElement {
    const r = el('div', 'flex flex-wrap gap-3');
    r.append(...nodes);
    return r;
  }

  function showScreen(): void {
    const screen = LESSON_ZERO_SCREENS[index];
    const body = screen.paragraphs.map((p) => el('p', 'm-0 mb-3 last:mb-0', p));
    const buttons: HTMLElement[] = [];
    const isLast = index === LESSON_ZERO_SCREENS.length - 1;

    if (isLast) {
      const finish = createButton({ label: 'Finish introduction' });
      finish.addEventListener('click', () => void finishLesson(finish));
      buttons.push(finish);
    } else {
      buttons.push(createButton({ label: 'Next', onClick: () => go(index + 1) }));
    }
    if (index > 0) buttons.push(createButton({ label: 'Back', variant: 'secondary', onClick: () => go(index - 1) }));

    frame(`Screen ${index + 1} of ${LESSON_ZERO_SCREENS.length}`, screen.title, createCard({ body }), row(...buttons));
  }

  function go(next: number): void {
    index = Math.max(0, Math.min(LESSON_ZERO_SCREENS.length - 1, next));
    showScreen();
  }

  async function finishLesson(button: HTMLButtonElement): Promise<void> {
    if (finished || button.disabled) return; // one request only, even on a double-click
    setButtonBusy(button, true);
    const token = await started!;
    const result = await completeLessonZero({
      completionToken: token.completionToken,
      contentVersion: token.contentVersion,
    });
    finished = true;

    const amount = formatCents(result.startingCashGrantCents);
    const message = result.grantApplied
      ? `You received ${amount} starting cash.`
      : `Your ${amount} starting cash was already added to your wallet.`;
    const cont = createButton({ label: 'Continue', onClick: () => onDone?.() });
    frame(
      'Complete',
      'Introduction finished',
      createStatusPanel({ kind: 'success', message }),
      el('p', 'm-0 text-muted', `Wallet: ${formatCents(result.walletBalanceCents)}`),
      createPill('Sample response', 'mock'),
      row(cont),
    );
  }

  showScreen();
}
