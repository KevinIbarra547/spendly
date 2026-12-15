/**
 * Entry for the dev-only world preview page (`apps/web/world-dev.html`).
 * Mounts the Phase 1 placeholder scene into the page root. Nothing here runs
 * on the public landing page; onboarding screens will use `mountWorld`
 * directly in Phase 2 (PR #25 review agreement).
 *
 * Below the scene it renders the placeholder turn request from
 * `sim-state.ts` — the payload shape the Game path will send to Ethan's
 * engine backend (BU6). Mock data only: nothing is posted anywhere.
 */

import { mountWorld, getActiveWorldController } from './world-preview';
import { createPlaceholderTurnRequest } from './sim-state';
import { renderRealLifeSummaryFallback } from './fallback';
import { buildPlaybackPlan, PlaybackValidationError, type PlaybackInput } from './playback';
import {
  MOCK_BILLS_DUE_TURN_NUMBER,
  MOCK_CLOSED_VISIT_PLAYBACK,
  MOCK_TURN_ID,
  MOCK_TURN_NUMBER,
  MOCK_VISIT_PLAYBACK,
} from './mock-playback';

const root = document.getElementById('world-dev-root');
if (root) {
  mountWorld(root);
  mountTurnRequestPanel(root);
  mountPlaybackPanel(root);
}

/** Renders the placeholder turn request as a labelled dev-only panel. */
function mountTurnRequestPanel(container: HTMLElement): void {
  const section = document.createElement('section');
  section.className = 'world-dev-turn-request';
  section.setAttribute('aria-labelledby', 'world-dev-turn-request-title');
  section.style.cssText =
    'display:none;box-sizing:border-box;max-width:1440px;margin:24px auto 48px;padding:0 24px;' +
    'font-family:Inter, system-ui, sans-serif;';

  const title = document.createElement('h2');
  title.id = 'world-dev-turn-request-title';
  title.textContent = 'Placeholder turn request (mock data, not sent)';
  title.style.cssText = 'margin:0 0 4px;font-size:20px;color:#172033;';

  const blurb = document.createElement('p');
  blurb.textContent =
    'Payload shape for Ethan\'s engine backend, assembled from ' +
    'Spendly_Engine_Expressions.md and the Appendix A.2 Sticker Shop defaults. ' +
    'The engine owns all money math; this panel never posts anywhere.';
  blurb.style.cssText = 'margin:0 0 12px;color:#596579;font-size:14px;';

  const pre = document.createElement('pre');
  pre.setAttribute('data-turn-request-payload', '');
  pre.style.cssText =
    'box-sizing:border-box;margin:0;padding:16px;background:#101827;color:#C3CEDB;' +
    'border-radius:12px;overflow:auto;font:12px/1.5 ui-monospace, SFMono-Regular, monospace;';
  pre.textContent = JSON.stringify(createPlaceholderTurnRequest(), null, 2);

  section.append(title, blurb, pre);
  container.append(section);
}

/**
 * Day playback section (BU6): plays the labelled mock day in the 3D stage
 * with 1x / 2x / Skip controls. Reduced-motion users get the Real-life
 * summary instead of animation (BU6 AC 8). Malformed mock data routes to the
 * same fallback (BU6 AC 10).
 */
function mountPlaybackPanel(container: HTMLElement): void {
  const section = document.createElement('section');
  section.className = 'world-dev-playback';
  section.setAttribute('aria-labelledby', 'world-dev-playback-title');
  section.style.cssText =
    'box-sizing:border-box;max-width:1440px;margin:0 auto 48px;padding:0 24px;' +
    'font-family:Inter, system-ui, sans-serif;';

  const title = document.createElement('h2');
  title.id = 'world-dev-playback-title';
  title.textContent = 'Day playback (mock data — the engine owns every outcome)';
  title.style.cssText = 'margin:0 0 4px;font-size:20px;color:#172033;';

  const blurb = document.createElement('p');
  blurb.textContent =
    'Plays the mock day from mock-playback.ts in the world above. The world module ' +
    'computes nothing about money or purchases: every decision on screen comes from ' +
    'the mock reasonCode, exactly as it will from Ethan\'s engine visitPlayback.';
  blurb.style.cssText = 'margin:0 0 12px;color:#596579;font-size:14px;';

  const controls = document.createElement('div');
  controls.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;';

  const buttonStyle =
    'box-sizing:border-box;padding:8px 16px;border:none;border-radius:8px;' +
    'font:600 14px/1 Inter, system-ui, sans-serif;cursor:pointer;';

  /** Labelled mock day variants (BU6 AC 7): open, closed, and a bills-due turn. */
  const dayVariants: Array<{
    label: string;
    attr: string;
    primary: boolean;
    input: PlaybackInput;
  }> = [
    {
      label: 'Play day',
      attr: 'data-play-day',
      primary: true,
      input: { turnId: MOCK_TURN_ID, turnNumber: MOCK_TURN_NUMBER, visitPlayback: [...MOCK_VISIT_PLAYBACK] },
    },
    {
      label: 'Play closed day',
      attr: 'data-play-closed-day',
      primary: false,
      input: { turnId: MOCK_TURN_ID, visitPlayback: [...MOCK_CLOSED_VISIT_PLAYBACK] },
    },
    {
      label: 'Play bills-due day',
      attr: 'data-play-bills-due-day',
      primary: false,
      input: { turnId: MOCK_TURN_ID, turnNumber: MOCK_BILLS_DUE_TURN_NUMBER, visitPlayback: [...MOCK_VISIT_PLAYBACK] },
    },
  ];

  const playButtons = dayVariants.map((variant) => {
    const button = document.createElement('button');
    button.textContent = variant.label;
    button.setAttribute(variant.attr, '');
    button.style.cssText =
      buttonStyle + (variant.primary ? 'background:#2563eb;color:#ffffff;' : 'background:#e2e8f0;color:#172033;');
    return button;
  });

  const speedOne = document.createElement('button');
  speedOne.textContent = '1x';
  speedOne.setAttribute('aria-pressed', 'true');
  speedOne.style.cssText = buttonStyle + 'background:#e2e8f0;color:#172033;';

  const speedTwo = document.createElement('button');
  speedTwo.textContent = '2x';
  speedTwo.setAttribute('aria-pressed', 'false');
  speedTwo.style.cssText = buttonStyle + 'background:#e2e8f0;color:#172033;';

  const skipButton = document.createElement('button');
  skipButton.textContent = 'Skip';
  skipButton.disabled = true;
  skipButton.style.cssText = buttonStyle + 'background:#e2e8f0;color:#172033;';

  const status = document.createElement('span');
  status.setAttribute('data-playback-status', '');
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'Mock day not played yet.';
  status.style.cssText = 'color:#596579;font-size:13px;';

  controls.append(...playButtons, speedOne, speedTwo, skipButton, status);
  section.append(title, blurb, controls);
  container.append(section);

  let handle: { setSpeed(multiplier: number): void; skip(): void } | null = null;
  let speed = 1;

  function setSpeedButtons(next: number): void {
    speed = next;
    speedOne.setAttribute('aria-pressed', String(next === 1));
    speedTwo.setAttribute('aria-pressed', String(next === 2));
    handle?.setSpeed(next);
  }

  function setControlsPlaying(playing: boolean): void {
    for (const button of playButtons) button.disabled = playing;
    skipButton.disabled = !playing;
  }

  function showFallback(reason: string): void {
    const stage = container.querySelector<HTMLElement>('.world-stage');
    if (stage) renderRealLifeSummaryFallback(stage, reason);
    status.textContent = 'Day playback fell back to the Real-life summary.';
    setControlsPlaying(false);
  }

  async function playDay(variant: (typeof dayVariants)[number]): Promise<void> {
    // BU6 AC 8: reduced-motion users get the summary instead of animation.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      showFallback('Reduced motion is on: the animated day playback is replaced by the summary.');
      return;
    }
    const controller = await getActiveWorldController();
    if (!controller) {
      showFallback('The 3D scene did not load.');
      return;
    }
    try {
      const plan = buildPlaybackPlan({ ...variant.input });
      setControlsPlaying(true);
      status.textContent = 'Playing the mock day…';
      const playback = controller.runDayPlayback(plan);
      if (!playback) {
        showFallback('The 3D scene was not ready.');
        return;
      }
      handle = playback;
      playback.setSpeed(speed);
      const outcome = await playback.finished;
      handle = null;
      setControlsPlaying(false);
      status.textContent = outcome === 'skipped'
        ? 'Day playback skipped — scene reset.'
        : `Mock day finished in ${plan.totalDuration.toFixed(1)}s at 1x.`;
    } catch (error) {
      if (error instanceof PlaybackValidationError) {
        showFallback(error.message);
        return;
      }
      throw error;
    }
  }

  dayVariants.forEach((variant, index) => {
    playButtons[index].addEventListener('click', () => void playDay(variant));
  });
  speedOne.addEventListener('click', () => setSpeedButtons(1));
  speedTwo.addEventListener('click', () => setSpeedButtons(2));
  skipButton.addEventListener('click', () => handle?.skip());
}
