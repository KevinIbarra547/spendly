import type { RadioOption } from '../ui';

/**
 * The three onboarding survey questions and the play-path choice (SPEC A.7 "Onboarding survey
 * and path selection"; values match A.22 OnboardingPatch). Labels are player-facing copy.
 */
export interface SurveyQuestion {
  field: 'primaryGoal' | 'experience' | 'learningFocus';
  legend: string;
  options: RadioOption[];
}

export const SURVEY_QUESTIONS: readonly SurveyQuestion[] = [
  {
    field: 'primaryGoal',
    legend: 'What do you most want to do in Spendly?',
    options: [
      { value: 'manage_money', label: 'Manage my money', description: 'Budgets, bills and saving.' },
      { value: 'start_business', label: 'Start a business', description: 'Set prices, buy stock and serve customers.' },
      { value: 'learn_investing', label: 'Learn about investing', description: 'Practice with a paper stock portfolio.' },
    ],
  },
  {
    field: 'experience',
    legend: 'How much do you already know about money?',
    options: [
      { value: 'beginner', label: 'Just starting out' },
      { value: 'intermediate', label: 'I know some of the basics' },
      { value: 'advanced', label: 'I know quite a lot' },
    ],
  },
  {
    field: 'learningFocus',
    legend: 'What would you like to learn first?',
    options: [
      { value: 'budgeting', label: 'Budgeting' },
      { value: 'business', label: 'Running a business' },
      { value: 'investing', label: 'Investing' },
    ],
  },
];

export const PATH_OPTIONS: RadioOption[] = [
  {
    value: 'real_life',
    label: 'Real-life path',
    description: 'A calm dashboard with cards, tables and charts.',
  },
  {
    value: 'game',
    label: 'Game path',
    description: 'A playful 3D street with shops and customers.',
  },
];
