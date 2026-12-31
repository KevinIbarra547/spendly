/// <reference types="vite/client" />
/**
 * Sign-up screen (card #5, SPEC O1 / "Accounts and age eligibility" / A.22 RegisterRequest).
 * Built against the labelled MOCK in ../mocks/auth.ts. No network, no money.
 */
import { AGE_POLICY_VERSION, mockRegister, type RegisterResponse } from '../mocks/auth';
import { createButton, createStatusPanel, createTextField, setButtonBusy, setFieldError } from '../ui';
import { mountAuthPage, paragraph } from './page';
import { validatePassword, validateUsername } from './validation';

const page = mountAuthPage(document.getElementById('auth-root')!);

function checkbox(id: string, label: string): { el: HTMLDivElement; input: HTMLInputElement; error: HTMLElement } {
  const el = document.createElement('div');
  el.className = 'flex flex-col gap-1';
  const row = document.createElement('label');
  row.className = 'flex items-start gap-2 min-h-control items-center';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = id;
  input.name = id;
  input.className = 'w-5 h-5';
  row.append(input, document.createTextNode(label));
  const error = paragraph('', 'text-sm text-danger');
  error.id = `${id}-error`;
  error.hidden = true;
  input.setAttribute('aria-describedby', error.id);
  el.append(row, error);
  return { el, input, error };
}

function setCheckError(c: { input: HTMLInputElement; error: HTMLElement }, message: string | null): void {
  c.error.textContent = message ?? '';
  c.error.hidden = !message;
  if (message) c.input.setAttribute('aria-invalid', 'true');
  else c.input.removeAttribute('aria-invalid');
}

function formStep(): void {
  const username = createTextField({
    id: 'username',
    label: 'Username',
    hint: '3–20 lowercase letters, numbers or underscores. No email needed.',
    required: true,
    autocomplete: 'username',
  });
  const password = createTextField({
    id: 'password',
    label: 'Password',
    type: 'password',
    hint: '12–128 characters. Spaces are fine; no other rules.',
    required: true,
    autocomplete: 'new-password',
  });
  const age = checkbox('age-confirmed', 'I am at least 13 years old.');
  const recovery = checkbox(
    'recovery-ack',
    'I understand Spendly shows my recovery code once, and there is no email reset. I will save it.',
  );

  const formError = document.createElement('div');
  formError.setAttribute('aria-live', 'polite');

  const submit = createButton({ label: 'Create account', type: 'submit' });
  const form = document.createElement('form');
  form.noValidate = true;
  form.className = 'flex flex-col gap-4';
  form.append(username, password, age.el, recovery.el, formError, submit);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const u = (username.querySelector('input') as HTMLInputElement).value;
    const p = (password.querySelector('input') as HTMLInputElement).value;

    const errors = {
      u: validateUsername(u),
      p: validatePassword(p),
      age: age.input.checked ? null : 'Please confirm you are at least 13 to create an account.',
      rec: recovery.input.checked ? null : 'Please confirm you will save your recovery code.',
    };
    setFieldError(username, errors.u);
    setFieldError(password, errors.p);
    setCheckError(age, errors.age);
    setCheckError(recovery, errors.rec);
    formError.replaceChildren();
    const firstBad = [
      errors.u && username,
      errors.p && password,
      errors.age && age.el,
      errors.rec && recovery.el,
    ].find(Boolean) as HTMLElement | undefined;
    if (firstBad) {
      firstBad.querySelector('input')?.focus();
      return;
    }

    setButtonBusy(submit, true, 'Creating account…');
    formError.replaceChildren(createStatusPanel({ kind: 'loading', message: 'Creating your account…' }));
    try {
      const res = await mockRegister({
        username: u,
        password: p,
        ageConfirmed: true,
        agePolicyVersion: AGE_POLICY_VERSION,
        recoveryCodeAcknowledged: true,
      });
      successStep(res);
    } catch {
      formError.replaceChildren(
        createStatusPanel({ kind: 'error', message: 'We could not create your account. Please try again.' }),
      );
      setButtonBusy(submit, false);
    }
  });

  page.show(
    'Create your account',
    paragraph('Spendly uses a username, not an email. Everything in Spendly is play money.'),
    form,
    paragraph('Already have an account?', 'text-muted'),
    linkTo('/login.html', 'Log in'),
  );
}

function linkTo(href: string, label: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = label;
  a.className = 'font-semibold';
  return a;
}

/** Recovery code is shown once here and never kept anywhere else. */
function successStep(res: RegisterResponse): void {
  const code = document.createElement('p');
  code.className = 'm-0 p-4 rounded-card border border-border bg-surface font-mono text-lg break-all select-all';
  code.dataset.recoveryCode = '';
  code.textContent = res.recoveryCode;

  const next = document.createElement('a');
  next.href = '/onboarding.html';
  next.className = 'inline-flex items-center justify-center min-h-control rounded-control px-5 bg-primary text-surface font-semibold no-underline';
  next.textContent = 'Continue';

  page.show(
    'Account created',
    createStatusPanel({ kind: 'success', message: `Welcome, ${res.username}!` }),
    paragraph('Save this recovery code now. It is shown only once, and it is the only way to get back in if you forget your password.', 'font-semibold text-danger'),
    code,
    next,
  );
}

formStep();
