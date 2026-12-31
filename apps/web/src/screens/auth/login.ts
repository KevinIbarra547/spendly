/// <reference types="vite/client" />
/**
 * Log-in screen (card #5, SPEC O1 / A.22 LoginRequest). Built against the labelled MOCK in
 * ../mocks/auth.ts. A failed log-in shows ONE generic message (never says whether the username
 * exists); a 429 LOGIN_LOCKED shows its own message.
 */
import { MockApiError, mockLogin } from '../mocks/auth';
import { createButton, createStatusPanel, createTextField, setButtonBusy } from '../ui';
import { mountAuthPage, paragraph } from './page';

const page = mountAuthPage(document.getElementById('auth-root')!);

const GENERIC_FAILURE = 'That username and password did not match. Please try again.';
const LOCKED = 'Too many tries. This account is locked for 15 minutes. Please try again later.';

const username = createTextField({ id: 'username', label: 'Username', required: true, autocomplete: 'username' });
const password = createTextField({
  id: 'password',
  label: 'Password',
  type: 'password',
  required: true,
  autocomplete: 'current-password',
});
const status = document.createElement('div');
status.setAttribute('aria-live', 'polite');
const submit = createButton({ label: 'Log in', type: 'submit' });

const form = document.createElement('form');
form.noValidate = true;
form.className = 'flex flex-col gap-4';
form.append(username, password, status, submit);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  const u = (username.querySelector('input') as HTMLInputElement).value.trim();
  const p = (password.querySelector('input') as HTMLInputElement).value;
  if (!u || !p) {
    // Format rules are deliberately not shown on log-in, so nothing is revealed about accounts.
    status.replaceChildren(createStatusPanel({ kind: 'error', message: 'Enter your username and password.' }));
    return;
  }

  setButtonBusy(submit, true, 'Logging in…');
  status.replaceChildren(createStatusPanel({ kind: 'loading', message: 'Logging in…' }));
  try {
    const res = await mockLogin({ username: u, password: p });
    const next = document.createElement('a');
    next.href = '/app.html';
    next.className = 'inline-flex items-center justify-center min-h-control rounded-control px-5 bg-primary text-surface font-semibold no-underline';
    next.textContent = 'Continue';
    status.replaceChildren(createStatusPanel({ kind: 'success', message: `Welcome back, ${res.username}!` }), next);
    submit.hidden = true;
  } catch (err) {
    const locked = err instanceof MockApiError && err.status === 429 && err.code === 'LOGIN_LOCKED';
    status.replaceChildren(createStatusPanel({ kind: 'error', message: locked ? LOCKED : GENERIC_FAILURE }));
    setButtonBusy(submit, false);
  }
});

const signup = document.createElement('a');
signup.href = '/signup.html';
signup.textContent = 'Create account';
signup.className = 'font-semibold';

page.show('Log in', form, paragraph('New to Spendly?'), signup);
