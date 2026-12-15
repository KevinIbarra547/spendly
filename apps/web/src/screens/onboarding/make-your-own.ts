/**
 * Make Your Own rules (card #136, SPEC A.8): name 3–24 characters, base type make_goods /
 * resell / service (not big_build in MVP), model online / physical, selling price $0.01 to
 * $8.00 in whole cents. The server re-checks everything (and the prohibited-name filter);
 * these checks only give the player fast, clear feedback.
 */
import type { OnboardingPatch } from '../mocks/onboarding';

export type CustomBusinessDraft = NonNullable<OnboardingPatch['customBusinessDraft']>;

export const MIN_PRICE_CENTS = 1; // $0.01
export const MAX_PRICE_CENTS = 800; // $8.00 (A.8)
export const MYO_BASE_TYPES = ['make_goods', 'resell', 'service'] as const;

/**
 * Turns typed dollars ("2", "2.5", "2.50", "$2.50") into integer cents by reading the digits,
 * so no floating-point math is involved. Returns null for anything that isn't a plain amount
 * with at most 2 decimals.
 */
export function parsePriceToCents(text: string): number | null {
  const match = /^\$?(\d{1,6})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const dollars = Number(match[1]);
  const cents = Number((match[2] ?? '').padEnd(2, '0'));
  return dollars * 100 + cents;
}

export interface MyoInput {
  name: string;
  baseType: string | null;
  model: string | null;
  priceText: string;
}

export type MyoErrors = Partial<Record<'name' | 'baseType' | 'model' | 'price', string>>;

/** Validates the form; returns errors per field, or the draft when everything is valid. */
export function validateMakeYourOwn(input: MyoInput): { errors: MyoErrors; draft: CustomBusinessDraft | null } {
  const errors: MyoErrors = {};
  const name = input.name.trim();
  if (name.length < 3 || name.length > 24) errors.name = 'Use 3 to 24 characters.';
  if (!MYO_BASE_TYPES.includes(input.baseType as (typeof MYO_BASE_TYPES)[number])) {
    errors.baseType = 'Choose what your business does.';
  }
  if (input.model !== 'online' && input.model !== 'physical') errors.model = 'Choose online or physical.';
  const cents = parsePriceToCents(input.priceText);
  if (cents === null) errors.price = 'Enter a price like 2.50.';
  else if (cents < MIN_PRICE_CENTS || cents > MAX_PRICE_CENTS) errors.price = 'Price must be from $0.01 to $8.00.';

  if (Object.keys(errors).length > 0) return { errors, draft: null };
  return {
    errors,
    draft: {
      displayName: name,
      baseType: input.baseType as CustomBusinessDraft['baseType'],
      model: input.model as CustomBusinessDraft['model'],
      priceCents: cents!,
    },
  };
}
