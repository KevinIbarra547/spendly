// @vitest-environment happy-dom
// Home screen (card #95) against the MOCK dashboard.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mountHome } from '../src/screens/home';
import { MOCK_DASHBOARD, scenarioFromUrl } from '../src/screens/mocks/dashboard';

let section: HTMLElement;
let wallet: HTMLElement;
let day: HTMLElement;
const openCoach = vi.fn();

async function mount(scenario: 'success' | 'empty' | 'error' | 'loading') {
  const done = mountHome(section, { wallet, day }, { openCoach }, scenario);
  await vi.advanceTimersByTimeAsync(300);
  if (scenario !== 'loading') await done;
}

const region = (name: string) => section.querySelector<HTMLElement>(`[data-region="${name}"]`)!;

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '<section data-screen="home"></section><strong id="w">—</strong><strong id="d">—</strong>';
  section = document.querySelector('section')!;
  wallet = document.getElementById('w')!;
  day = document.getElementById('d')!;
  openCoach.mockReset();
});
afterEach(() => vi.useRealTimers());

/** The section's accessible name, resolved from aria-labelledby (review feedback on #119). */
function accessibleName(el: HTMLElement): string | null {
  const id = el.getAttribute('aria-labelledby');
  return id ? (document.getElementById(id)?.textContent ?? null) : null;
}

describe('Home screen', () => {
  it.each(['loading', 'error', 'success', 'empty'] as const)(
    'the Home section is still named "Home" in the %s state',
    async (scenario) => {
      await mount(scenario);
      expect(accessibleName(section)).toBe('Home');
      expect(section.querySelectorAll('#view-home')).toHaveLength(1);
    },
  );

  it('keeps the name after Retry moves from error to success', async () => {
    await mount('error');
    section.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    await vi.advanceTimersByTimeAsync(300);
    expect(accessibleName(section)).toBe('Home');
    expect(section.querySelectorAll('#view-home')).toHaveLength(1);
  });

  it('shows the loading state first', async () => {
    await mount('loading');
    expect(section.querySelector('[data-status="loading"]')).not.toBeNull();
    expect(section.textContent).toContain('Loading your home screen');
  });

  it('success: wallet, day and the business, with money only from formatCents', async () => {
    await mount('success');
    expect(region('wallet').textContent).toContain('$100.00');
    expect(region('wallet').textContent).toContain('Day1');
    const business = region('businesses');
    expect(business.textContent).toContain('Sticker Shop');
    expect(business.textContent).toContain('Make goods · Online');
    expect(business.textContent).toContain('$2.00');
    expect(business.textContent).toContain('10 in stock');
  });

  it('keeps the paper portfolio separate from the wallet', async () => {
    await mount('success');
    expect(region('paper-portfolio').textContent).toContain('$1,000.00');
    expect(region('wallet').textContent).not.toContain('$1,000.00');
    expect(region('paper-portfolio').textContent).not.toContain('$100.00');
  });

  it('updates the header wallet and day pills from the same data', async () => {
    await mount('success');
    expect(wallet.textContent).toBe('$100.00');
    expect(day.textContent).toBe(String(MOCK_DASHBOARD.currentTurn));
  });

  it('Advance day is disabled and the Coach button opens the Coach', async () => {
    await mount('success');
    const buttons = Array.from(section.querySelectorAll('button'));
    expect(buttons.find((b) => b.textContent === 'Advance day')!.disabled).toBe(true);
    buttons.find((b) => b.textContent === 'Ask the AI Coach')!.click();
    expect(openCoach).toHaveBeenCalledOnce();
  });

  it('shows labelled placeholders for next month-end and alerts (no calculation)', async () => {
    await mount('success');
    expect(region('month-end').textContent).toContain('Coming soon');
    expect(region('alerts').textContent).toContain('Coming soon');
  });

  it('empty: no business yet, with a link to Business', async () => {
    await mount('empty');
    expect(region('businesses').textContent).toContain('No business yet');
    expect(region('businesses').querySelector('a')!.getAttribute('href')).toBe('#business');
  });

  it('error: alert with support code, and Retry loads the dashboard', async () => {
    await mount('error');
    const alert = section.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain('Support code: req_mock_dashboard_error');
    alert.querySelector('button')!.click();
    await vi.advanceTimersByTimeAsync(300);
    expect(region('wallet').textContent).toContain('$100.00');
  });

  it('reads the review scenario from ?mock=', () => {
    expect(scenarioFromUrl('?mock=empty')).toBe('empty');
    expect(scenarioFromUrl('?mock=nope')).toBe('success');
    expect(scenarioFromUrl('')).toBe('success');
  });
});
