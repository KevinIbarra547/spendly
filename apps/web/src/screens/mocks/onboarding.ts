/**
 * MOCK — onboarding data for the survey + path picker (card #93).
 *
 * The types below are copied exactly from SPEC.md Appendix A.22 ("Authentication and
 * onboarding"). They are not in `packages/contracts` yet; switch these imports to
 * `@spendly/contracts` once Ethan adds them. Nothing here talks to a server.
 */

// --- A.22 shared types (copied) ---
export type UUID = string;
export type MoneyCents = number;
export type PlayPath = 'game' | 'real_life';
export type BusinessModel = 'online' | 'physical';

// --- A.22 OnboardingPatch (copied exactly) ---
export type OnboardingPatch = {
  primaryGoal: 'manage_money' | 'start_business' | 'learn_investing';
  experience: 'beginner' | 'intermediate' | 'advanced';
  learningFocus: 'budgeting' | 'business' | 'investing';
  playPath: PlayPath;
  surveySkipped: boolean;
  selectedBusinessAction: 'catalog' | 'make_my_own' | 'suggest_a_business';
  selectedBusinessCatalogId?: string;
  customBusinessDraft?: {
    displayName: string;
    baseType: 'make_goods' | 'resell' | 'service';
    model: BusinessModel;
    priceCents: MoneyCents;
  };
  suggestionId?: UUID;
};

/**
 * What the survey + path picker steps collect. A.22 sends the survey, path and business
 * choice in ONE save (`PATCH /account/onboarding`), and the business step is a later card,
 * so this card only builds a draft. When the survey is skipped, SPEC (A.7) sets only
 * `experience: "beginner"` and `surveySkipped: true`; it gives no default for
 * `primaryGoal` or `learningFocus`, so they stay empty here (open question on #93).
 */
export type OnboardingDraft = Partial<
  Pick<
    OnboardingPatch,
    | 'primaryGoal'
    | 'experience'
    | 'learningFocus'
    | 'playPath'
    | 'surveySkipped'
    | 'selectedBusinessAction'
    | 'selectedBusinessCatalogId'
    | 'customBusinessDraft'
  >
>;

/** MOCK save: records the draft in memory only. No network request is made. */
export const mockOnboardingRequests: OnboardingDraft[] = [];

export async function saveOnboardingDraft(draft: OnboardingDraft): Promise<{ saved: true; mock: true }> {
  mockOnboardingRequests.push({ ...draft });
  return { saved: true, mock: true };
}
