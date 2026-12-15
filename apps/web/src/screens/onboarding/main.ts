/// <reference types="vite/client" />
/**
 * Onboarding: survey + play-path picker (card #93) + business picker (card #136), SPEC O2 / A.7 / A.18.
 * Step 1 survey (or skip) → step 2 Game/Real-life path → step 3 business → step 4 → Lesson 0.
 * Saves only to a labelled MOCK; no network calls, no money, no game calculations.
 */
import '../../styles.css';
import { saveOnboardingDraft, type OnboardingDraft, type PlayPath } from '../mocks/onboarding';
import { mountLessonZero } from '../lesson-zero/lesson-zero';
import { fetchBusinessCatalog, mvpItems } from '../mocks/business-catalog';
import { buildBusinessStep } from './business-step';
import { createButton, createCard, createPill, createRadioGroup, getRadioValue, setButtonBusy } from '../ui';
import { PATH_OPTIONS, SURVEY_QUESTIONS } from './questions';

const TOTAL_STEPS = 4;
const root = document.getElementById('onboarding-root')!;
const draft: OnboardingDraft = {};

const shell = document.createElement('div');
shell.className = 'min-h-screen flex flex-col';
shell.innerHTML = `
  <header class="flex items-center gap-3 px-4 py-3 bg-surface border-b border-border">
    <span class="inline-flex items-center gap-2 font-bold text-xl">
      <span class="brand-mark" aria-hidden="true">$</span>Spendly
    </span>
    <span id="step-label" class="ml-auto text-sm text-muted" aria-live="polite"></span>
  </header>
  <main id="onboarding" class="flex-1 w-full max-w-2xl mx-auto p-4 md:p-6"></main>`;
root.append(shell);
const main = shell.querySelector<HTMLElement>('#onboarding')!;
const stepLabel = shell.querySelector<HTMLElement>('#step-label')!;

/** Replaces the step content, updates "Step N of 4" and moves focus to the new heading. */
function showStep(step: number, title: string, ...content: Node[]): void {
  stepLabel.textContent = `Step ${step} of ${TOTAL_STEPS}`;
  const heading = document.createElement('h1');
  heading.className = 'text-2xl outline-none';
  heading.tabIndex = -1;
  heading.textContent = title;
  const wrapper = document.createElement('div');
  wrapper.className = 'flex flex-col gap-5';
  wrapper.append(heading, ...content);
  main.replaceChildren(wrapper);
  heading.focus();
}

function buttonRow(...buttons: HTMLElement[]): HTMLElement {
  const row = document.createElement('div');
  row.className = 'flex flex-wrap gap-3';
  row.append(...buttons);
  return row;
}

function note(text: string, className = 'text-muted'): HTMLParagraphElement {
  const p = document.createElement('p');
  p.className = `m-0 ${className}`;
  p.textContent = text;
  return p;
}

// --- Step 1: survey ---
function surveyStep(): void {
  const groups = SURVEY_QUESTIONS.map((q) => ({
    field: q.field,
    el: createRadioGroup({ name: q.field, legend: q.legend, options: q.options, value: draft[q.field] }),
  }));
  const error = note('', 'text-danger font-semibold');
  error.setAttribute('role', 'alert');
  error.hidden = true;

  const cont = createButton({
    label: 'Continue',
    onClick: () => {
      const missing = groups.filter((g) => !getRadioValue(g.el));
      if (missing.length > 0) {
        error.textContent = `Please answer all 3 questions, or choose "Skip survey". (${missing.length} left)`;
        error.hidden = false;
        missing[0].el.querySelector('input')?.focus();
        return;
      }
      for (const g of groups) Object.assign(draft, { [g.field]: getRadioValue(g.el) });
      draft.surveySkipped = false;
      pathStep();
    },
  });
  const skip = createButton({
    label: 'Skip survey',
    variant: 'ghost',
    onClick: () => {
      // SPEC A.7: skipping sets Beginner + surveySkipped; no other defaults are defined.
      delete draft.primaryGoal;
      delete draft.learningFocus;
      draft.experience = 'beginner';
      draft.surveySkipped = true;
      pathStep();
    },
  });

  showStep(
    1,
    'Tell us about you',
    note('Three quick questions so Spendly can suggest where to start. Your answers never change the rules or give anyone extra money.'),
    createCard({ body: groups.map((g) => g.el).flatMap((el, i) => (i ? [spacer(), el] : [el])) }),
    error,
    buttonRow(cont, skip),
  );
}

function spacer(): HTMLElement {
  const hr = document.createElement('hr');
  hr.className = 'my-5 border-0 border-t border-border';
  return hr;
}

// --- Step 2: Game / Real-life path ---
function previewPath(path: string | null): void {
  if (path === 'game') document.documentElement.dataset.path = 'game';
  else delete document.documentElement.dataset.path;
}

function pathStep(): void {
  const group = createRadioGroup({
    name: 'playPath',
    legend: 'Choose how Spendly looks',
    hint: 'Same rules and numbers, different look. You can switch later.',
    options: PATH_OPTIONS,
    value: draft.playPath,
    onChange: (value) => previewPath(value),
  });
  previewPath(draft.playPath ?? null);

  const error = note('', 'text-danger font-semibold');
  error.setAttribute('role', 'alert');
  error.hidden = true;

  const back = createButton({ label: 'Back', variant: 'secondary', onClick: () => surveyStep() });
  const cont = createButton({ label: 'Continue' });
  cont.addEventListener('click', async () => {
    const path = getRadioValue(group) as PlayPath | null;
    if (!path) {
      error.textContent = 'Please choose a path to continue.';
      error.hidden = false;
      group.querySelector('input')?.focus();
      return;
    }
    draft.playPath = path;
    void businessStep();
  });

  const content: Node[] = [];
  if (draft.surveySkipped) {
    content.push(
      note(
        'You skipped the survey, so you start as a beginner. Money lessons are open now; Business and Stocks lessons unlock after you finish the survey later.',
      ),
    );
  }
  content.push(createCard({ body: group }), error, buttonRow(cont, back));
  showStep(2, 'Pick your look', ...content);
}

// --- Step 3: choose a business (card #136) ---
async function businessStep(): Promise<void> {
  const catalog = await fetchBusinessCatalog(); // MOCK GET /business-catalog
  const step = buildBusinessStep(mvpItems(catalog), draft);

  const error = note('', 'text-danger font-semibold');
  error.setAttribute('role', 'alert');
  error.hidden = true;

  const back = createButton({ label: 'Back', variant: 'secondary', onClick: () => pathStep() });
  const cont = createButton({ label: 'Continue' });
  cont.addEventListener('click', async () => {
    const { choice, problems } = step.read();
    if (!choice) {
      error.textContent = problems.join(' ');
      error.hidden = false;
      return;
    }
    draft.selectedBusinessAction = choice.action;
    if (choice.action === 'catalog') {
      draft.selectedBusinessCatalogId = choice.catalogId;
      delete draft.customBusinessDraft;
    } else {
      draft.customBusinessDraft = choice.custom;
      delete draft.selectedBusinessCatalogId;
    }
    setButtonBusy(cont, true);
    await saveOnboardingDraft(draft); // MOCK: stays in memory, no network request
    setButtonBusy(cont, false);
    doneStep();
  });

  showStep(
    3,
    'Choose your business',
    note('Pick what you want to run. You open it after Lesson 0, once you have your starting cash.'),
    ...step.nodes,
    error,
    buttonRow(cont, back),
  );
}

// --- Step 4: summary, then Lesson 0 ---
function doneStep(): void {
  const back = createButton({ label: 'Back', variant: 'secondary', onClick: () => void businessStep() });
  const lesson = createButton({
    label: 'Continue to Lesson 0',
    onClick: () => {
      stepLabel.textContent = 'Lesson 0';
      mountLessonZero(main, () => {
        location.href = '/app.html#home';
      });
    },
  });
  // The mock keeps choices in memory only (a refresh loses them), so don't claim they are saved.
  const notSaved = note("Your choices aren't saved in this preview.", 'font-semibold');
  notSaved.dataset.previewNote = '';
  const content: Node[] = [
    notSaved,
    createCard({
      heading: 'Next: Lesson 0',
      headingLevel: 2,
      body: 'A short introduction to how Spendly works. When you finish it, you get your starting cash.',
    }),
    buttonRow(lesson, back),
  ];

  if (import.meta.env.DEV) {
    // Dev-only: shows what would be sent to the server later. Never in the production build.
    const pre = document.createElement('pre');
    pre.className = 'm-0 p-3 overflow-x-auto text-sm bg-canvas border border-border rounded-control';
    pre.textContent = JSON.stringify(draft, null, 2);
    const box = document.createElement('div');
    box.className = 'flex flex-col gap-2';
    box.append(createPill('Onboarding draft that would be saved', 'mock'), pre);
    content.push(box);
  }
  showStep(4, 'Preview complete', ...content);
}

surveyStep();
