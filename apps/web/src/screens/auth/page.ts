/** Shared page frame for the sign-up and log-in screens (welcome-page look, theme tokens only). */
import '../../styles.css';
import { createPill } from '../ui';

export interface AuthPage {
  main: HTMLElement;
  /** Replaces the page content and moves focus to the new heading. */
  show(title: string, ...content: Node[]): void;
}

export function mountAuthPage(root: HTMLElement): AuthPage {
  const shell = document.createElement('div');
  shell.className = 'min-h-screen flex flex-col';
  shell.innerHTML = `
    <header class="flex items-center gap-3 px-4 py-3 bg-surface border-b border-border">
      <a class="inline-flex items-center gap-2 font-bold text-xl text-text no-underline" href="/" aria-label="Spendly home">
        <span class="brand-mark" aria-hidden="true">$</span>Spendly
      </a>
    </header>
    <main id="auth" class="flex-1 w-full max-w-md mx-auto p-4 md:p-6"></main>`;
  root.append(shell);
  const main = shell.querySelector<HTMLElement>('#auth')!;

  return {
    main,
    show(title, ...content) {
      const heading = document.createElement('h1');
      heading.className = 'text-2xl outline-none';
      heading.tabIndex = -1;
      heading.textContent = title;
      const wrapper = document.createElement('div');
      wrapper.className = 'flex flex-col gap-5';
      wrapper.append(heading, mockBadge(), ...content);
      main.replaceChildren(wrapper);
      heading.focus();
    },
  };
}

function mockBadge(): HTMLElement {
  const wrap = document.createElement('p');
  wrap.className = 'm-0';
  wrap.append(createPill('No real account is created', 'mock'));
  return wrap;
}

export function paragraph(text: string, className = 'text-muted'): HTMLParagraphElement {
  const p = document.createElement('p');
  p.className = `m-0 ${className}`;
  p.textContent = text;
  return p;
}
