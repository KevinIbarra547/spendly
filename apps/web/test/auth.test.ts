// @vitest-environment happy-dom
// Sign-up + log-in screens (card #5). Uses the MOCK in screens/mocks/auth.ts only.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validatePassword, validateUsername } from '../src/screens/auth/validation';

async function load(screen: 'signup' | 'login') {
  vi.resetModules();
  document.body.innerHTML = '<div id="auth-root"></div>';
  const mock = await import('../src/screens/mocks/auth');
  mock.mockAuthRequests.length = 0;
  if (screen === 'signup') await import('../src/screens/auth/signup');
  else await import('../src/screens/auth/login');
  return mock;
}

const flush = () => new Promise((r) => setTimeout(r, 0));
const input = (id: string) => document.getElementById(id) as HTMLInputElement;
const type = (id: string, value: string) => {
  input(id).value = value;
};
const submit = () => document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
const text = () => document.body.textContent ?? '';

describe('username rules', () => {
  it.each(['abc', 'a_b', 'player_1', 'a'.repeat(20), '1up'])('accepts %s', (u) => {
    expect(validateUsername(u)).toBeNull();
  });
  it.each(['ab', 'a'.repeat(21), 'Player', 'has space', '_abc', 'abc_', 'a__b', 'émile'])('rejects %s', (u) => {
    expect(validateUsername(u)).not.toBeNull();
  });
});

describe('password rules', () => {
  it('needs 12 to 128 characters and has no composition rules', () => {
    expect(validatePassword('a'.repeat(11))).not.toBeNull();
    expect(validatePassword('a'.repeat(12))).toBeNull();
    expect(validatePassword('a'.repeat(128))).toBeNull();
    expect(validatePassword('a'.repeat(129))).not.toBeNull();
    expect(validatePassword('correct horse battery')).toBeNull();
  });
  it('counts characters, not UTF-16 units', () => {
    expect(validatePassword('😀'.repeat(12))).toBeNull();
  });
});

describe('sign-up screen', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('shows text errors for a bad username and password and makes no request', async () => {
    const mock = await load('signup');
    type('username', 'Bad__Name');
    type('password', 'short');
    submit();
    await flush();
    expect(document.getElementById('username-error')!.hidden).toBe(false);
    expect(document.getElementById('password-error')!.textContent).toContain('at least 12');
    expect(mock.mockAuthRequests).toHaveLength(0);
  });

  it('blocks sign-up without the age box or the recovery acknowledgement', async () => {
    const mock = await load('signup');
    type('username', 'player_one');
    type('password', 'a long enough password');
    submit();
    await flush();
    expect(text()).toContain('at least 13');
    expect(mock.mockAuthRequests).toHaveLength(0);
    input('age-confirmed').click();
    submit();
    await flush();
    expect(text()).toContain('save your recovery code');
    expect(mock.mockAuthRequests).toHaveLength(0);
  });

  it('shows the recovery code once after a successful mock sign-up', async () => {
    const mock = await load('signup');
    type('username', 'player_one');
    type('password', 'a long enough password');
    input('age-confirmed').click();
    input('recovery-ack').click();
    submit();
    await flush();
    expect(mock.mockAuthRequests).toEqual([{ route: 'POST /auth/register' }]);
    const code = document.querySelector('[data-recovery-code]')!.textContent!;
    expect(code).toMatch(/^([0-9A-F]{8}-){7}[0-9A-F]{8}$/);
    expect(text()).toContain('shown only once');
    expect(document.querySelector<HTMLAnchorElement>('a[href="/onboarding.html"]')).not.toBeNull();
  });

  it('sends only one request when submitted twice quickly', async () => {
    const mock = await load('signup');
    type('username', 'player_one');
    type('password', 'a long enough password');
    input('age-confirmed').click();
    input('recovery-ack').click();
    submit();
    submit();
    await flush();
    expect(mock.mockAuthRequests).toHaveLength(1);
  });
});

describe('log-in screen', () => {
  it('shows one generic message for a failed log-in', async () => {
    await load('login');
    type('username', 'someone');
    type('password', 'wrong-password-123');
    submit();
    await flush();
    expect(text()).toContain('did not match');
    expect(text()).not.toMatch(/no such|not found|does not exist|locked/i);
    expect(input('username').getAttribute('aria-invalid')).toBeNull();
  });

  it('shows a separate message for a locked account (429 LOGIN_LOCKED)', async () => {
    await load('login');
    type('username', 'locked_user');
    type('password', 'whatever-password');
    submit();
    await flush();
    expect(text()).toContain('locked for 15 minutes');
  });

  it('succeeds and links on to the app', async () => {
    const mock = await load('login');
    type('username', 'player_one');
    type('password', 'a long enough password');
    submit();
    await flush();
    expect(mock.mockAuthRequests).toEqual([{ route: 'POST /auth/login' }]);
    expect(document.querySelector<HTMLAnchorElement>('a[href="/app.html"]')).not.toBeNull();
  });

  it('asks for both fields when one is empty, without a request', async () => {
    const mock = await load('login');
    type('username', 'player_one');
    submit();
    await flush();
    expect(text()).toContain('Enter your username and password');
    expect(mock.mockAuthRequests).toHaveLength(0);
  });
});
