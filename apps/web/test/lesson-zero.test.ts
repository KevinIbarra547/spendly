// @vitest-environment happy-dom
// Lesson 0 (card #94) against the MOCK start/complete.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LESSON_ZERO_SCREENS, mountLessonZero } from '../src/screens/lesson-zero/lesson-zero';
import { mockLessonZeroCalls, resetLessonZeroMock } from '../src/screens/mocks/lesson-zero';

let container: HTMLElement;
const onDone = vi.fn();

const heading = () => container.querySelector('h1')!.textContent;
const button = (label: string) =>
  Array.from(container.querySelectorAll('button')).find((b) => b.textContent === label);
const completeCalls = () => mockLessonZeroCalls.filter((c) => c.kind === 'complete');

async function toLastScreen() {
  button('Next')!.click();
  button('Next')!.click();
}

beforeEach(() => {
  vi.useFakeTimers();
  resetLessonZeroMock();
  onDone.mockReset();
  document.body.innerHTML = '<main></main>';
  container = document.querySelector('main')!;
  mountLessonZero(container, onDone);
});
afterEach(() => vi.useRealTimers());

describe('Lesson 0', () => {
  it('has exactly three fixed screens (SPEC A.7) and asks for a completion token on open', () => {
    expect(LESSON_ZERO_SCREENS).toHaveLength(3);
    expect(heading()).toBe('Your wallet and your days');
    expect(container.textContent).toContain('Screen 1 of 3');
    expect(mockLessonZeroCalls[0]).toEqual({ kind: 'start', body: { contentVersion: 'lesson-0-mock' } });
  });

  it('Next and Back move between screens; there is no quiz', async () => {
    button('Next')!.click();
    expect(heading()).toBe('Your business and your look');
    button('Back')!.click();
    expect(heading()).toBe('Your wallet and your days');
    await toLastScreen();
    expect(heading()).toBe("You're ready");
    expect(container.querySelector('input, fieldset')).toBeNull(); // no quiz questions
  });

  it('Finish introduction only appears on the last screen', async () => {
    expect(button('Finish introduction')).toBeUndefined();
    await toLastScreen();
    expect(button('Finish introduction')).toBeDefined();
  });

  it('Finish shows the $100.00 starting cash from the response, formatted from cents', async () => {
    await toLastScreen();
    button('Finish introduction')!.click();
    await vi.advanceTimersByTimeAsync(300);
    expect(heading()).toBe('Introduction finished');
    expect(container.textContent).toContain('You received $100.00 starting cash.');
    expect(completeCalls()[0].body).toEqual({ completionToken: 'mock-completion-token', contentVersion: 'lesson-0-mock' });
  });

  it('a double-click sends only one complete request and the button shows Working…', async () => {
    await toLastScreen();
    const finish = button('Finish introduction')!;
    finish.click();
    finish.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(finish.disabled).toBe(true);
    expect(finish.textContent).toBe('Working…');
    await vi.advanceTimersByTimeAsync(300);
    expect(completeCalls()).toHaveLength(1);
  });

  it('after finishing there is no way back to Finish; Continue calls onDone', async () => {
    await toLastScreen();
    button('Finish introduction')!.click();
    await vi.advanceTimersByTimeAsync(300);
    expect(button('Back')).toBeUndefined();
    expect(button('Finish introduction')).toBeUndefined();
    button('Continue')!.click();
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('if the grant was already applied, it says so instead of granting again (D19)', async () => {
    // First player run grants; a second mount (e.g. reopened lesson) gets grantApplied: false.
    await toLastScreen();
    button('Finish introduction')!.click();
    await vi.advanceTimersByTimeAsync(300);
    mountLessonZero(container);
    await toLastScreen();
    button('Finish introduction')!.click();
    await vi.advanceTimersByTimeAsync(300);
    expect(container.textContent).toContain('Your $100.00 starting cash was already added to your wallet.');
    expect(container.textContent).not.toContain('You received');
  });
});
