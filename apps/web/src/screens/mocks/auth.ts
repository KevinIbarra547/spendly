/**
 * MOCK — sign-up and log-in (card #5). No network request is made.
 *
 * The types below are copied exactly from SPEC.md Appendix A.22 ("Authentication and
 * onboarding"). They are not in `packages/contracts` yet; switch these imports to
 * `@spendly/contracts` and replace `mockRegister` / `mockLogin` with real `fetch` calls
 * to `POST /auth/register` and `POST /auth/login` once Ethan ships them.
 *
 * Demo rules for this mock only (the real server is the authority):
 *   - log-in with password `wrong-password-123` → 401 (generic failure)
 *   - log-in with username `locked_user`        → 429 LOGIN_LOCKED
 *   - any other valid-looking log-in succeeds; sign-up always succeeds.
 */

export type UUID = string;
export type ISODateTime = string;

// --- A.22 (copied exactly) ---
export type RegisterRequest = {
  username: string;
  password: string;
  ageConfirmed: true;
  agePolicyVersion: string;
  recoveryCodeAcknowledged: true;
};
export type RegisterResponse = {
  userId: UUID;
  username: string;
  recoveryCode: string; // shown once only
  sessionExpiresAt: ISODateTime;
};
export type LoginRequest = { username: string; password: string };
export type LoginResponse = { userId: UUID; username: string; sessionExpiresAt: ISODateTime };

/** Placeholder: SPEC.md does not define `agePolicyVersion` yet (open question on card #5). */
export const AGE_POLICY_VERSION = 'mock-age-policy-v0';

/** Shape of a failed request (A.22: 401 generic failure, 429 `LOGIN_LOCKED`). */
export class MockApiError extends Error {
  constructor(
    readonly status: number,
    readonly code?: 'LOGIN_LOCKED',
  ) {
    super(code ?? `HTTP ${status}`);
  }
}

export const mockAuthRequests: Array<{ route: string }> = [];

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const expiry = () => new Date(Date.now() + SEVEN_DAYS_MS).toISOString();
const uuid = () => crypto.randomUUID();

function mockRecoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return hex.match(/.{8}/g)!.join('-').toUpperCase();
}

export async function mockRegister(req: RegisterRequest): Promise<RegisterResponse> {
  mockAuthRequests.push({ route: 'POST /auth/register' });
  return { userId: uuid(), username: req.username, recoveryCode: mockRecoveryCode(), sessionExpiresAt: expiry() };
}

export async function mockLogin(req: LoginRequest): Promise<LoginResponse> {
  mockAuthRequests.push({ route: 'POST /auth/login' });
  if (req.username === 'locked_user') throw new MockApiError(429, 'LOGIN_LOCKED');
  if (req.password === 'wrong-password-123') throw new MockApiError(401);
  return { userId: uuid(), username: req.username, sessionExpiresAt: expiry() };
}
