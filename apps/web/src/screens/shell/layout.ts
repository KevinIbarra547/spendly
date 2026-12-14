import { createElement, Bot, Menu, X, type IconNode } from 'lucide';
import { SECTIONS } from './sections';

/** Renders a Lucide icon as a decorative SVG (labels always come from visible text). */
export function icon(node: IconNode, size = 20): SVGElement {
  const svg = createElement(node);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  return svg;
}

const control =
  'inline-flex items-center justify-center gap-2 min-h-control rounded-control px-3 ' +
  'border border-border bg-surface text-text font-semibold cursor-pointer hover:bg-canvas';

/**
 * Static shell markup: left nav (drawer on compact), header, workspace, Coach panel.
 * Only theme-token classes (bg-canvas, bg-surface, border-border, text-muted, ...); no hex colors.
 */
export function renderShell(root: HTMLElement): void {
  root.innerHTML = `
  <div class="flex h-screen overflow-hidden">
    <nav id="nav" aria-label="Main"
      class="fixed inset-y-0 left-0 z-30 w-64 -translate-x-full transition-transform
             data-[open=true]:translate-x-0 md:static md:translate-x-0 md:w-24 lg:w-56
             bg-surface border-r border-border overflow-y-auto">
      <div class="flex items-center justify-between gap-2 p-4 md:justify-center lg:justify-start">
        <a href="#home" class="inline-flex items-center gap-2 font-bold text-xl text-text no-underline">
          <span class="brand-mark" aria-hidden="true">$</span>
          <span class="md:sr-only lg:not-sr-only">Spendly</span>
        </a>
        <button type="button" id="nav-close" class="${control} md:hidden" aria-label="Close menu"></button>
      </div>
      <ul class="list-none m-0 p-2 flex flex-col gap-1">
        ${SECTIONS.map(
          (s) => `
        <li>
          <a href="#${s.key}" data-nav="${s.key}"
            class="flex items-center gap-3 min-h-control rounded-control px-3 text-text no-underline
                   hover:bg-canvas aria-[current=page]:bg-canvas aria-[current=page]:font-bold
                   aria-[current=page]:text-primary md:flex-col md:gap-1 md:py-2 md:text-xs
                   lg:flex-row lg:gap-3 lg:text-base">
            <span data-icon="${s.key}" class="inline-flex"></span>
            <span>${s.label}</span>
          </a>
        </li>`,
        ).join('')}
      </ul>
    </nav>
    <div id="nav-backdrop" hidden class="fixed inset-0 z-20 bg-text/40 md:hidden"></div>

    <div class="flex flex-1 flex-col min-w-0">
      <header class="flex flex-wrap items-center gap-2 px-4 py-2 min-h-16 bg-surface border-b border-border">
        <button type="button" id="nav-open" class="${control} md:hidden"
          aria-label="Open menu" aria-controls="nav" aria-expanded="false"></button>
        <h1 id="section-title" class="m-0 text-xl flex-1 min-w-0 truncate">Home</h1>

        <div class="inline-flex flex-wrap items-center gap-2 text-sm">
          <span class="inline-flex items-center gap-1 rounded-control border border-border px-2 py-1">
            Wallet: <strong>—</strong> <em class="text-muted not-italic">(Mock)</em>
          </span>
          <span class="inline-flex items-center gap-1 rounded-control border border-border px-2 py-1">
            Day: <strong>—</strong> <em class="text-muted not-italic">(Mock)</em>
          </span>
        </div>

        <div role="group" aria-label="Play path (changes the look only)" class="inline-flex rounded-control border border-border overflow-hidden">
          <button type="button" data-path-option="real-life" aria-pressed="true"
            class="min-h-control px-3 bg-surface text-text cursor-pointer border-0 font-semibold
                   aria-[pressed=true]:bg-primary aria-[pressed=true]:text-surface">Real-life</button>
          <button type="button" data-path-option="game" aria-pressed="false"
            class="min-h-control px-3 bg-surface text-text cursor-pointer border-0 font-semibold
                   aria-[pressed=true]:bg-primary aria-[pressed=true]:text-surface">Game</button>
        </div>

        <button type="button" id="coach-open" class="${control}"
          aria-controls="coach" aria-expanded="false"><span data-icon="coach" class="inline-flex"></span>AI Coach</button>
      </header>

      <main id="workspace" tabindex="-1" class="flex-1 overflow-y-auto outline-none">
        ${SECTIONS.map(
          (s) => `
        <section data-screen="${s.key}" aria-labelledby="view-${s.key}" hidden>
          <div class="max-w-page mx-auto p-4 md:p-6">
            <div class="bg-surface border border-border rounded-card p-6">
              <h2 id="view-${s.key}" class="text-2xl">${s.label}</h2>
              <p class="text-muted m-0">Placeholder: the ${s.label} screen comes later (SPEC A.18). No real data yet.</p>
            </div>
          </div>
        </section>`,
        ).join('')}
      </main>
    </div>

    <aside id="coach" aria-labelledby="coach-title" hidden
      class="fixed inset-x-0 bottom-0 z-30 max-h-[70vh] md:static md:max-h-none md:w-80 lg:w-96">
      <div class="flex h-full flex-col bg-surface border-t border-border rounded-t-card
                  md:border-t-0 md:border-l md:rounded-none">
        <div class="flex items-center justify-between gap-2 p-4 border-b border-border">
          <h2 id="coach-title" class="m-0 text-lg">AI Coach</h2>
          <button type="button" id="coach-close" class="${control}" aria-label="Close AI Coach"></button>
        </div>
        <div class="p-4 overflow-y-auto">
          <p class="m-0 mb-3">Ask the Coach when you're stuck. It explains things in plain words; it never changes your money, prices or game.</p>
          <p class="text-muted m-0 text-sm">Placeholder: Coach chat comes later (SPEC AC1).</p>
        </div>
      </div>
    </aside>
  </div>`;

  root.querySelectorAll<HTMLElement>('[data-icon]').forEach((slot) => {
    const key = slot.dataset.icon;
    const section = SECTIONS.find((s) => s.key === key);
    if (section) slot.append(icon(section.icon));
    if (key === 'coach') slot.append(icon(Bot));
  });
  root.querySelector('#nav-open')?.append(icon(Menu));
  root.querySelector('#nav-close')?.append(icon(X));
  root.querySelector('#coach-close')?.append(icon(X));
}
