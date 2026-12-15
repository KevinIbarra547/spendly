import { CircleAlert } from 'lucide';
import { icon } from './icon';

export interface TextFieldOptions {
  id: string;
  label: string;
  type?: 'text' | 'password' | 'number';
  value?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  autocomplete?: string;
}

/**
 * Labelled input with optional hint and error. Hint and error are linked with
 * aria-describedby; errors use text + icon, never color alone (A.18).
 */
export function createTextField(options: TextFieldOptions): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex flex-col gap-1';
  wrapper.dataset.textField = options.id;

  const label = document.createElement('label');
  label.htmlFor = options.id;
  label.className = 'font-semibold text-text';
  label.textContent = options.label;

  const input = document.createElement('input');
  input.id = options.id;
  input.name = options.id;
  input.type = options.type ?? 'text';
  input.value = options.value ?? '';
  input.required = Boolean(options.required);
  if (options.autocomplete) input.autocomplete = options.autocomplete as AutoFill;
  input.className =
    'min-h-control rounded-control border border-border bg-surface text-text px-3 font-sans text-base ' +
    'aria-[invalid=true]:border-danger';

  wrapper.append(label, input);

  if (options.hint) {
    const hint = document.createElement('p');
    hint.id = `${options.id}-hint`;
    hint.className = 'm-0 text-sm text-muted';
    hint.textContent = options.hint;
    wrapper.append(hint);
  }

  const error = document.createElement('p');
  error.id = `${options.id}-error`;
  error.className = 'm-0 text-sm text-danger inline-flex items-center gap-1';
  error.hidden = true;
  wrapper.append(error);

  setFieldError(wrapper, options.error ?? null);
  return wrapper;
}

/** Shows or clears the field's error message and keeps aria attributes in sync. */
export function setFieldError(field: HTMLDivElement, message: string | null): void {
  const input = field.querySelector<HTMLInputElement>('input')!;
  const error = field.querySelector<HTMLElement>(`#${CSS.escape(input.id)}-error`)!;
  const hintId = field.querySelector(`#${CSS.escape(input.id)}-hint`) ? `${input.id}-hint` : null;

  error.replaceChildren();
  if (message) {
    error.append(icon(CircleAlert, 16), document.createTextNode(message));
    error.hidden = false;
    input.setAttribute('aria-invalid', 'true');
  } else {
    error.hidden = true;
    input.removeAttribute('aria-invalid');
  }
  const describedBy = [hintId, message ? error.id : null].filter(Boolean).join(' ');
  if (describedBy) input.setAttribute('aria-describedby', describedBy);
  else input.removeAttribute('aria-describedby');
}
