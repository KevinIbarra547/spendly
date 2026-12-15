/**
 * Onboarding business step (card #136, SPEC O2 / A.2 / A.8): pick one of the 18 MVP starter
 * businesses, or Make Your Own. Only builds the choice; nothing is created or paid for here
 * (the business is created after Lesson 0's $100 grant, per the onboarding flow).
 */
import type { BusinessCatalogItem } from '../mocks/business-catalog';
import type { OnboardingDraft } from '../mocks/onboarding';
import { createRadioGroup, createTextField, formatCents, getRadioValue, setFieldError } from '../ui';
import { validateMakeYourOwn, type CustomBusinessDraft } from './make-your-own';

const BASE_LABEL: Record<string, string> = { make_goods: 'Make goods', resell: 'Resell', service: 'Service' };
const MODEL_LABEL: Record<string, string> = { online: 'Online', physical: 'Physical' };

export type BusinessChoice =
  | { action: 'catalog'; catalogId: string }
  | { action: 'make_my_own'; custom: CustomBusinessDraft };

export interface BusinessStep {
  nodes: Node[];
  /** Returns the valid choice, or a list of problems (and marks the fields). */
  read: () => { choice: BusinessChoice | null; problems: string[] };
}

export function buildBusinessStep(items: BusinessCatalogItem[], draft: OnboardingDraft): BusinessStep {
  const action = createRadioGroup({
    name: 'businessAction',
    legend: 'How do you want to start?',
    options: [
      { value: 'catalog', label: 'Pick a starter business', description: 'Choose from 18 ready-made businesses.' },
      { value: 'make_my_own', label: 'Make your own', description: 'Name it, pick what it does, set your price.' },
    ],
    value: draft.selectedBusinessAction === 'make_my_own' ? 'make_my_own' : draft.selectedBusinessAction === 'catalog' ? 'catalog' : undefined,
    onChange: () => showPanel(),
  });

  // Starter list: the 18 MVP templates (Big Build is Stretch and never offered).
  const catalog = createRadioGroup({
    name: 'catalogId',
    legend: 'Starter businesses',
    options: items.map((item) => ({
      value: item.catalogId,
      label: item.name,
      description: `${BASE_LABEL[item.baseType] ?? item.baseType} · ${MODEL_LABEL[item.model]}`,
    })),
    value: draft.selectedBusinessCatalogId,
  });
  const catalogPanel = document.createElement('div');
  catalogPanel.dataset.panel = 'catalog';
  catalogPanel.append(catalog);

  // Make Your Own form (A.8).
  const custom = draft.customBusinessDraft;
  const name = createTextField({ id: 'myo-name', label: 'Business name', hint: '3 to 24 characters.', value: custom?.displayName });
  const baseType = createRadioGroup({
    name: 'myoBaseType',
    legend: 'What does it do?',
    options: [
      { value: 'make_goods', label: 'Make goods', description: 'You make things and sell them.' },
      { value: 'resell', label: 'Resell', description: 'You buy things and sell them for more.' },
      { value: 'service', label: 'Service', description: 'You do jobs for customers.' },
    ],
    value: custom?.baseType,
  });
  const model = createRadioGroup({
    name: 'myoModel',
    legend: 'Where do you sell?',
    options: [
      { value: 'online', label: 'Online' },
      { value: 'physical', label: 'In person (physical)' },
    ],
    value: custom?.model,
  });
  const price = createTextField({
    id: 'myo-price',
    label: 'Selling price (dollars)',
    hint: 'From $0.01 to $8.00, for example 2.50.',
    value: custom ? formatCents(custom.priceCents) : '', // display only; parsing accepts "$2.50"
  });
  const myoPanel = document.createElement('div');
  myoPanel.dataset.panel = 'make_my_own';
  const myoBox = document.createElement('div');
  myoBox.className = 'flex flex-col gap-5';
  myoBox.append(name, baseType, model, price);
  myoPanel.append(myoBox);

  function showPanel(): void {
    const value = getRadioValue(action);
    catalogPanel.hidden = value !== 'catalog';
    myoPanel.hidden = value !== 'make_my_own';
  }
  showPanel();

  function read(): { choice: BusinessChoice | null; problems: string[] } {
    const which = getRadioValue(action);
    if (which === 'catalog') {
      const id = getRadioValue(catalog);
      return id ? { choice: { action: 'catalog', catalogId: id }, problems: [] } : { choice: null, problems: ['Choose a starter business.'] };
    }
    if (which === 'make_my_own') {
      const result = validateMakeYourOwn({
        name: name.querySelector('input')!.value,
        baseType: getRadioValue(baseType),
        model: getRadioValue(model),
        priceText: price.querySelector('input')!.value,
      });
      setFieldError(name, result.errors.name ?? null);
      setFieldError(price, result.errors.price ?? null);
      const problems = [result.errors.name, result.errors.baseType, result.errors.model, result.errors.price].filter(
        (p): p is string => Boolean(p),
      );
      return result.draft ? { choice: { action: 'make_my_own', custom: result.draft }, problems: [] } : { choice: null, problems };
    }
    return { choice: null, problems: ['Choose a starter business or Make your own.'] };
  }

  return { nodes: [action, catalogPanel, myoPanel], read };
}
