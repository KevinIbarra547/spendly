/**
 * MOCK — Lesson 0 start/complete (card #94).
 *
 * Types are copied exactly from SPEC.md Appendix A.22 ("Authentication/CSRF and one-time
 * onboarding contracts"); switch to `@spendly/contracts` once Ethan adds them. No network.
 * The real server grants the one-time $100 (D19/F22) in one database transaction; this mock
 * only imitates the response shape, including "already granted" on a repeat.
 */

export type MoneyCents = number;
export type ISODateTime = string;

// --- A.22 (copied exactly) ---
export type LessonZeroStartRequest = { contentVersion: string };
export type LessonZeroStartResponse = { completionToken: string; expiresAt: ISODateTime; contentVersion: string };
export type LessonZeroCompleteRequest = { completionToken: string; contentVersion: string };
export type LessonZeroCompleteResponse = {
  completed: true;
  grantApplied: boolean;
  startingCashGrantCents: 10000;
  walletBalanceCents: MoneyCents;
  lessonZeroCompletedAt: ISODateTime;
};

/** SPEC does not name a Lesson 0 content version; this placeholder is MOCK only. */
export const MOCK_CONTENT_VERSION = 'lesson-0-mock';

/** Every mock call is recorded here so tests (and reviewers) can see what would be sent. */
export const mockLessonZeroCalls: Array<{ kind: 'start' | 'complete'; body: object }> = [];
let granted = false;

export function resetLessonZeroMock(): void {
  mockLessonZeroCalls.length = 0;
  granted = false;
}

/** MOCK `POST /onboarding/lesson-0/start`. */
export async function startLessonZero(req: LessonZeroStartRequest): Promise<LessonZeroStartResponse> {
  mockLessonZeroCalls.push({ kind: 'start', body: req });
  return {
    completionToken: 'mock-completion-token',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    contentVersion: req.contentVersion,
  };
}

/**
 * MOCK `POST /onboarding/lesson-0/complete`. The first call reports the grant as applied;
 * any later call reports `grantApplied: false`, like the server's one-time grant marker.
 * Sample wallet balance: a new player who had $0 before the grant.
 */
export function completeLessonZero(req: LessonZeroCompleteRequest, delayMs = 300): Promise<LessonZeroCompleteResponse> {
  mockLessonZeroCalls.push({ kind: 'complete', body: req });
  const grantApplied = !granted;
  granted = true;
  return new Promise((resolve) =>
    setTimeout(
      () =>
        resolve({
          completed: true,
          grantApplied,
          startingCashGrantCents: 10000,
          walletBalanceCents: 10000,
          lessonZeroCompletedAt: new Date().toISOString(),
        }),
      delayMs,
    ),
  );
}
