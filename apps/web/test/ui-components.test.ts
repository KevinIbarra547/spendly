// @vitest-environment happy-dom
// Unit tests for the shared UI components (card #96).
import { describe, expect, it, vi } from 'vitest';

import {
  createButton,
  createPill,
  createRadioGroup,
  createStatusPanel,
  createTextField,
  getRadioValue,
  setButtonBusy,
  setFieldError,
} from '../src/screens/ui';

describe('Button', () => {
  it('busy state disables the button and shows "Working…", then restores the label', () => {
    const button = createButton({ label: 'Save' });
    setButtonBusy(button, true);
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.textContent).toBe('Working…');
    setButtonBusy(button, false);
    expect(button.disabled).toBe(false);
    expect(button.textContent).toBe('Save');
  });

  it('defaults to type="button" so it never submits a form by accident', () => {
    expect(createButton({ label: 'Go' }).type).toBe('button');
  });

  it('calls onClick', () => {
    const onClick = vi.fn();
    createButton({ label: 'Go', onClick }).click();
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('TextField', () => {
  it('links the hint, and adds aria-invalid + the error id when an error is set', () => {
    const field = createTextField({ id: 'name', label: 'Name', hint: '3 to 24 characters.' });
    const input = field.querySelector('input')!;
    expect(input.getAttribute('aria-describedby')).toBe('name-hint');
    expect(input.hasAttribute('aria-invalid')).toBe(false);

    setFieldError(field, 'Too short.');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('name-hint name-error');
    expect(field.querySelector('#name-error')!.textContent).toBe('Too short.');

    setFieldError(field, null);
    expect(input.hasAttribute('aria-invalid')).toBe(false);
    expect(input.getAttribute('aria-describedby')).toBe('name-hint');
  });

  it('has a label tied to the input', () => {
    const field = createTextField({ id: 'pw', label: 'Password', type: 'password' });
    expect(field.querySelector('label')!.htmlFor).toBe('pw');
  });
});

describe('RadioGroup', () => {
  const options = [
    { value: 'a', label: 'Option A' },
    { value: 'b', label: 'Option B' },
  ];

  it('renders a fieldset with a legend and one labelled radio per option', () => {
    const group = createRadioGroup({ name: 'pick', legend: 'Pick one', options });
    expect(group.tagName).toBe('FIELDSET');
    expect(group.querySelector('legend')!.textContent).toBe('Pick one');
    expect(group.querySelectorAll('input[type="radio"]')).toHaveLength(2);
    expect(group.querySelector('label[for="pick-a"]')).not.toBeNull();
  });

  it('reports the selected value', () => {
    const onChange = vi.fn();
    const group = createRadioGroup({ name: 'pick', legend: 'Pick one', options, value: 'a', onChange });
    document.body.append(group); // radios only act as one group once they are in the document
    expect(getRadioValue(group)).toBe('a');
    const b = group.querySelector<HTMLInputElement>('#pick-b')!;
    b.checked = true;
    b.dispatchEvent(new Event('change'));
    expect(getRadioValue(group)).toBe('b');
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('StatusPanel', () => {
  it('error state is an alert with a retry button and the support code', () => {
    const onRetry = vi.fn();
    const panel = createStatusPanel({ kind: 'error', message: 'Failed.', onRetry, requestId: 'req_1' });
    expect(panel.getAttribute('role')).toBe('alert');
    panel.querySelector('button')!.click();
    expect(onRetry).toHaveBeenCalledOnce();
    expect(panel.textContent).toContain('Support code: req_1');
  });

  it('loading and success states are polite status messages', () => {
    expect(createStatusPanel({ kind: 'loading' }).getAttribute('role')).toBe('status');
    expect(createStatusPanel({ kind: 'success', message: 'Saved.' }).getAttribute('role')).toBe('status');
  });
});

describe('Pill', () => {
  it('mock pills always say "(Mock)" in text, not only by style', () => {
    expect(createPill('Wallet: $0.00', 'mock').textContent).toBe('Wallet: $0.00 (Mock)');
  });
});
