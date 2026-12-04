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

import { mountWorld } from './world-preview';
import { createPlaceholderTurnRequest } from './sim-state';

const root = document.getElementById('world-dev-root');
if (root) {
  mountWorld(root);
  mountTurnRequestPanel(root);
}

/** Renders the placeholder turn request as a labelled dev-only panel. */
function mountTurnRequestPanel(container: HTMLElement): void {
  const section = document.createElement('section');
  section.className = 'world-dev-turn-request';
  section.setAttribute('aria-labelledby', 'world-dev-turn-request-title');
  section.style.cssText =
    'box-sizing:border-box;max-width:1440px;margin:24px auto 48px;padding:0 24px;' +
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
