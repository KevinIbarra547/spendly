export interface RadioOption {
  value: string;
  label: string;
  description?: string;
}

export interface RadioGroupOptions {
  /** Shared `name` for the radio inputs; also used to build ids. */
  name: string;
  legend: string;
  options: RadioOption[];
  value?: string;
  hint?: string;
  onChange?: (value: string) => void;
}

/**
 * Labelled choice list: native radios inside a fieldset + legend, so arrow keys,
 * screen readers and form validation work without extra code.
 */
export function createRadioGroup(options: RadioGroupOptions): HTMLFieldSetElement {
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'm-0 p-0 border-0 min-w-0';
  fieldset.dataset.radioGroup = options.name;

  const legend = document.createElement('legend');
  legend.className = 'p-0 mb-2 font-semibold text-text';
  legend.textContent = options.legend;
  fieldset.append(legend);

  if (options.hint) {
    const hint = document.createElement('p');
    hint.id = `${options.name}-hint`;
    hint.className = 'm-0 mb-2 text-sm text-muted';
    hint.textContent = options.hint;
    fieldset.setAttribute('aria-describedby', hint.id);
    fieldset.append(hint);
  }

  const list = document.createElement('div');
  list.className = 'flex flex-col gap-2';
  for (const option of options.options) {
    const id = `${options.name}-${option.value}`;
    const label = document.createElement('label');
    label.htmlFor = id;
    label.className =
      'flex items-start gap-3 min-h-control p-3 rounded-control border border-border bg-surface ' +
      'cursor-pointer hover:bg-canvas has-[:checked]:border-primary has-[:checked]:bg-canvas';

    const input = document.createElement('input');
    input.type = 'radio';
    input.id = id;
    input.name = options.name;
    input.value = option.value;
    input.className = 'mt-1 accent-primary';
    input.checked = option.value === options.value;
    input.addEventListener('change', () => options.onChange?.(option.value));

    const text = document.createElement('span');
    text.className = 'flex flex-col';
    const title = document.createElement('span');
    title.className = 'font-semibold';
    title.textContent = option.label;
    text.append(title);
    if (option.description) {
      const desc = document.createElement('span');
      desc.className = 'text-sm text-muted';
      desc.textContent = option.description;
      text.append(desc);
    }
    label.append(input, text);
    list.append(label);
  }
  fieldset.append(list);
  return fieldset;
}

/** The selected value of a radio group, or null when nothing is selected. */
export function getRadioValue(group: HTMLFieldSetElement): string | null {
  const radios = Array.from(group.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
  return radios.find((radio) => radio.checked)?.value ?? null;
}
