// @vitest-environment happy-dom
// Business picker (card #136): catalog filtering, Make Your Own rules, and the onboarding step.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MOCK_CATALOG, mvpItems } from '../src/screens/mocks/business-catalog';
import { parsePriceToCents, validateMakeYourOwn } from '../src/screens/onboarding/make-your-own';

describe('catalog (SPEC A.2 / O2)', () => {
  it('has the 20 A.2 templates and offers exactly the 18 MVP ones', () => {
    expect(MOCK_CATALOG.items).toHaveLength(20);
    const mvp = mvpItems(MOCK_CATALOG);
    expect(mvp).toHaveLength(18);
    expect(mvp.map((i) => i.name)).not.toContain('Food Truck');
    expect(mvp.map((i) => i.name)).not.toContain('Coffee Cart');
    expect(mvp.every((i) => i.baseType !== 'big_build')).toBe(true);
  });

  it('uses the SPEC example slug for Sticker Shop', () => {
    expect(MOCK_CATALOG.items[0]).toMatchObject({ catalogId: 'sticker-shop', name: 'Sticker Shop', model: 'online' });
  });
});

describe('parsePriceToCents (no floating-point math)', () => {
  it.each([
    ['2', 200],
    ['2.5', 250],
    ['2.50', 250],
    ['$2.50', 250],
    [' 0.01 ', 1],
    ['8.00', 800],
    ['0.29', 29],
  ])('%s -> %d cents', (text, cents) => {
    expect(parsePriceToCents(text)).toBe(cents);
  });

  it.each(['', 'abc', '2.505', '-1', '2,50', '1e2', '.5'])('rejects %j', (text) => {
    expect(parsePriceToCents(text)).toBeNull();
  });
});

describe('validateMakeYourOwn (SPEC A.8)', () => {
  const ok = { name: 'Sticker Lab', baseType: 'make_goods', model: 'online', priceText: '2.50' };

  it('accepts a valid business and returns the A.22 customBusinessDraft', () => {
    expect(validateMakeYourOwn(ok)).toEqual({
      errors: {},
      draft: { displayName: 'Sticker Lab', baseType: 'make_goods', model: 'online', priceCents: 250 },
    });
  });

  it.each([
    ['ab', 'name'],
    ['x'.repeat(25), 'name'],
  ])('name %j is rejected', (name, field) => {
    expect(validateMakeYourOwn({ ...ok, name }).errors).toHaveProperty(field);
  });

  it('only allows make_goods, resell or service (no big_build in MVP)', () => {
    expect(validateMakeYourOwn({ ...ok, baseType: 'big_build' }).errors).toHaveProperty('baseType');
    expect(validateMakeYourOwn({ ...ok, baseType: null }).errors).toHaveProperty('baseType');
    expect(validateMakeYourOwn({ ...ok, baseType: 'service' }).draft).not.toBeNull();
  });

  it('requires online or physical', () => {
    expect(validateMakeYourOwn({ ...ok, model: null }).errors).toHaveProperty('model');
  });

  it.each(['0', '0.00', '8.01', '9', 'abc'])('price %j is rejected', (priceText) => {
    expect(validateMakeYourOwn({ ...ok, priceText }).errors).toHaveProperty('price');
  });

  it.each(['0.01', '8.00'])('price %j at the edge of the range is allowed', (priceText) => {
    expect(validateMakeYourOwn({ ...ok, priceText }).draft).not.toBeNull();
  });
});

describe('onboarding business step', () => {
  const button = (label: string) => Array.from(document.querySelectorAll('button')).find((b) => b.textContent === label)!;
  const pick = (id: string) => (document.getElementById(id) as HTMLInputElement).click();
  const type = (id: string, value: string) => ((document.getElementById(id) as HTMLInputElement).value = value);
  const flush = () => new Promise((r) => setTimeout(r, 0));

  async function toBusinessStep() {
    vi.resetModules();
    document.body.innerHTML = '<div id="onboarding-root"></div>';
    const mock = await import('../src/screens/mocks/onboarding');
    mock.mockOnboardingRequests.length = 0;
    await import('../src/screens/onboarding/main');
    button('Skip survey').click();
    pick('playPath-real_life');
    button('Continue').click();
    await flush();
    return mock;
  }

  beforeEach(() => vi.restoreAllMocks());

  it('shows the 18 starter businesses and blocks Continue without a choice', async () => {
    await toBusinessStep();
    expect(document.getElementById('step-label')!.textContent).toBe('Step 3 of 4');
    expect(document.querySelectorAll('input[name="catalogId"]')).toHaveLength(18);
    button('Continue').click();
    await flush();
    const alert = document.querySelector('[role="alert"]:not([hidden])')!;
    expect(alert.textContent).toContain('Choose a starter business or Make your own.');
    expect(document.getElementById('step-label')!.textContent).toBe('Step 3 of 4');
  });

  it('Make your own: shows field errors, then saves the custom draft in cents', async () => {
    const mock = await toBusinessStep();
    pick('businessAction-make_my_own');
    type('myo-name', 'ab');
    type('myo-price', '8.01');
    button('Continue').click();
    await flush();
    expect(document.getElementById('myo-name')!.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById('myo-price')!.getAttribute('aria-invalid')).toBe('true');
    expect(mock.mockOnboardingRequests).toHaveLength(0);

    type('myo-name', 'Sticker Lab');
    pick('myoBaseType-make_goods');
    pick('myoModel-online');
    type('myo-price', '2.50');
    button('Continue').click();
    await flush();
    expect(mock.mockOnboardingRequests.at(-1)).toMatchObject({
      selectedBusinessAction: 'make_my_own',
      customBusinessDraft: { displayName: 'Sticker Lab', baseType: 'make_goods', model: 'online', priceCents: 250 },
    });
    expect(mock.mockOnboardingRequests.at(-1)).not.toHaveProperty('selectedBusinessCatalogId');
    expect(document.getElementById('step-label')!.textContent).toBe('Step 4 of 4');
    expect(button('Continue to Lesson 0')).toBeDefined();
  });
});
