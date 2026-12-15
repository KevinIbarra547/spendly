import type { IconNode } from 'lucide';
import { icon } from './icon';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export interface ButtonOptions {
  label: string;
  variant?: ButtonVariant;
  icon?: IconNode;
  type?: 'button' | 'submit';
  disabled?: boolean;
  /** Use when the visible label alone is not clear (e.g. an icon-only button). */
  ariaLabel?: string;
  onClick?: (event: MouseEvent) => void;
}

const BASE =
  'inline-flex items-center justify-center gap-2 min-h-control rounded-control px-5 border ' +
  'font-sans text-base font-semibold cursor-pointer no-underline ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

export const BUTTON_CLASSES: Record<ButtonVariant, string> = {
  primary: `${BASE} bg-primary text-surface border-transparent hover:bg-primary-hover`,
  secondary: `${BASE} bg-surface text-primary border-primary hover:bg-canvas`,
  ghost: `${BASE} bg-transparent text-text border-transparent hover:bg-canvas`,
};

/** Shared button (A.18: 44px minimum height, 8px radius, visible focus from the global style). */
export function createButton(options: ButtonOptions): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = options.type ?? 'button';
  button.className = BUTTON_CLASSES[options.variant ?? 'primary'];
  if (options.icon) button.append(icon(options.icon));
  const text = document.createElement('span');
  text.textContent = options.label;
  text.dataset.buttonLabel = '';
  button.append(text);
  button.dataset.label = options.label;
  if (options.ariaLabel) button.setAttribute('aria-label', options.ariaLabel);
  if (options.disabled) button.disabled = true;
  if (options.onClick) button.addEventListener('click', options.onClick);
  return button;
}

/**
 * Busy state for a button that started a request (A.18: mutation buttons disable while the
 * request is in flight and re-enable after success or failure).
 */
export function setButtonBusy(button: HTMLButtonElement, busy: boolean, busyLabel = 'Working…'): void {
  const text = button.querySelector<HTMLElement>('[data-button-label]');
  button.disabled = busy;
  button.setAttribute('aria-busy', String(busy));
  if (text) text.textContent = busy ? busyLabel : (button.dataset.label ?? '');
}
