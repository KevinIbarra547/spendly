export interface CardOptions {
  heading?: string;
  headingLevel?: 2 | 3 | 4;
  /** Text or nodes for the card body. */
  body?: string | Node | Node[];
}

/** Shared card: surface color, 1px border, 12px radius (A.18). */
export function createCard(options: CardOptions = {}): HTMLElement {
  const card = document.createElement('section');
  card.className = 'bg-surface text-text border border-border rounded-card p-6';
  if (options.heading) {
    const h = document.createElement(`h${options.headingLevel ?? 2}`);
    h.className = 'text-xl';
    h.textContent = options.heading;
    card.append(h);
  }
  if (typeof options.body === 'string') {
    const p = document.createElement('p');
    p.className = 'm-0';
    p.textContent = options.body;
    card.append(p);
  } else if (Array.isArray(options.body)) {
    card.append(...options.body);
  } else if (options.body) {
    card.append(options.body);
  }
  return card;
}
