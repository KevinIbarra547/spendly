// @vitest-environment happy-dom
// Onboarding survey + path picker flow (card #93). Uses the MOCK save only.
import { beforeEach, describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  document.body.innerHTML = '<div id="onboarding-root"></div>';
  delete document.documentElement.dataset.path;
  const mock = await import('../src/screens/mocks/onboarding');
  mock.mockOnboardingRequests.length = 0;
  await import('../src/screens/onboarding/main');
  return mock;
}

const button = (label: string) =>
  Array.from(document.querySelectorAll('button')).find((b) => b.textContent === label)!;
const pick = (id: string) => (document.getElementById(id) as HTMLInputElement).click();
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('onboarding survey + path picker', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('starts on step 1 with the three A.7 survey questions', async () => {
    await load();
    expect(document.getElementById('step-label')!.textContent).toBe('Step 1 of 4');
    expect(document.querySelectorAll('fieldset')).toHaveLength(3);
  });

  it('blocks Continue until all three questions are answered', async () => {
    await load();
    pick('primaryGoal-start_business');
    button('Continue').click();
    const alert = document.querySelector('[role="alert"]')!;
    expect(alert.hasAttribute('hidden')).toBe(false);
    expect(alert.textContent).toContain('2 left');
    expect(document.getElementById('step-label')!.textContent).toBe('Step 1 of 4');
  });

  it('full survey + Game path saves an OnboardingPatch-shaped draft to the mock', async () => {
    const mock = await load();
    pick('primaryGoal-start_business');
    pick('experience-intermediate');
    pick('learningFocus-business');
    button('Continue').click();
    expect(document.getElementById('step-label')!.textContent).toBe('Step 2 of 4');

    pick('playPath-game');
    expect(document.documentElement.dataset.path).toBe('game'); // live look preview
    button('Continue').click();
    await flush();
    expect(document.getElementById('step-label')!.textContent).toBe('Step 3 of 4');

    // Step 3 (card #136): pick a starter business.
    pick('businessAction-catalog');
    pick('catalogId-sticker-shop');
    button('Continue').click();
    await flush();

    expect(mock.mockOnboardingRequests).toEqual([
      {
        primaryGoal: 'start_business',
        experience: 'intermediate',
        learningFocus: 'business',
        surveySkipped: false,
        playPath: 'game',
        selectedBusinessAction: 'catalog',
        selectedBusinessCatalogId: 'sticker-shop',
      },
    ]);
    expect(document.getElementById('step-label')!.textContent).toBe('Step 4 of 4');
    // The summary step must not claim the choices are saved: the preview only keeps them in memory.
    expect(document.querySelector('h1')!.textContent).toBe('Preview complete');
    expect(document.querySelector('[data-preview-note]')!.textContent).toBe(
      "Your choices aren't saved in this preview.",
    );
    expect(document.body.textContent).not.toContain('Your choices are saved');
  });

  it('Skip survey sets beginner + surveySkipped only (SPEC A.7) and shows the locked note', async () => {
    const mock = await load();
    button('Skip survey').click();
    expect(document.body.textContent).toContain('Business and Stocks lessons unlock');

    pick('playPath-real_life');
    expect(document.documentElement.dataset.path).toBeUndefined();
    button('Continue').click();
    await flush();
    pick('businessAction-catalog');
    pick('catalogId-lemonade-stand');
    button('Continue').click();
    await flush();

    expect(mock.mockOnboardingRequests).toEqual([
      {
        experience: 'beginner',
        surveySkipped: true,
        playPath: 'real_life',
        selectedBusinessAction: 'catalog',
        selectedBusinessCatalogId: 'lemonade-stand',
      },
    ]);
  });
});
