/**
 * World preview section, Phase 1 (SPEC.md A.18).
 *
 * Public API for the landing/onboarding screens' owner (Kevin, PR #25 review):
 * - `mountWorld(container)` — mounts the preview stage into any container.
 *   Phase 2 will call this from the Game/Real-life path picker or Lesson 0.
 * - `initWorldPreview()` — convenience attach into the page's <main> element
 *   (no-op when there is none).
 *
 * The module never mounts itself: consumers call the mount explicitly, so
 * bundling this module costs nothing until a screen decides to mount it.
 */

import { renderRealLifeSummaryFallback } from './fallback';
import type { WorldSceneController } from './scene';

const INLINE = 'box-sizing:border-box;';

/**
 * Controller for the most recently mounted world stage, resolved once the
 * 3D scene is ready ('ready') or has fallen back ('failed'). Host pages use
 * it to drive day playback; null when nothing is mounted yet.
 */
let activeController: Promise<WorldSceneController | null> | null = null;

export function getActiveWorldController(): Promise<WorldSceneController | null> {
  return activeController ?? Promise.resolve(null);
}

export function mountWorld(container: HTMLElement): void {
  if (mountedStages.has(container)) return; // Guard against a double mount.
  mountedStages.add(container);

  const section = document.createElement('section');
  section.className = 'world-preview';
  section.setAttribute('aria-labelledby', 'world-preview-title');
  section.style.cssText = 'padding:48px 0;';

  const inner = document.createElement('div');
  inner.style.cssText = `${INLINE}max-width:1440px;margin:0 auto;padding:0 24px;`;

  const title = document.createElement('h2');
  title.id = 'world-preview-title';
  title.textContent = 'World preview (Game path placeholder)';
  title.style.cssText = 'margin:0 0 4px;font-size:28px;color:#172033;';

  const blurb = document.createElement('p');
  blurb.textContent =
    'Phase 1 placeholder scene: ground plus placeholder Sticker Shop and customer models from the asset manifest. Day playback (BU6) arrives in phase 2.';
  blurb.style.cssText = 'margin:0 0 16px;color:#596579;';

  const stage = document.createElement('div');
  stage.className = 'world-stage';
  stage.dataset.state = 'loading';
  stage.style.cssText = `${INLINE}height:360px;border-radius:12px;overflow:hidden;` +
    'background:#101827;position:relative;';

  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute(
    'aria-label',
    'Placeholder 3D world preview: a ground plane with the Sticker Shop and one customer standing beside it',
  );
  canvas.style.cssText = `${INLINE}width:100%;height:100%;display:block;`;

  const loading = document.createElement('p');
  loading.setAttribute('data-loading-note', '');
  loading.textContent = 'Loading placeholder world…';
  loading.setAttribute('aria-live', 'polite');
  loading.style.cssText = `${INLINE}margin:0;padding:16px;color:#C3CEDB;font:12px/1.5 Inter, system-ui, sans-serif;`;

  stage.append(loading, canvas);
  inner.append(title, blurb, stage);
  section.append(inner);

  container.append(section);
  activeController = bootstrapWorldScene(stage);
}

/** Convenience attach into the page's <main>; no-op when there is none. */
export function initWorldPreview(): void {
  const main = document.querySelector('main');
  if (main) mountWorld(main);
}

/** Containers that already hold a mounted world preview. */
const mountedStages = new Set<HTMLElement>();

/**
 * Loads the scene (and, through it, `assets.ts` and the three.js loaders)
 * dynamically. If any module in that subtree fails to resolve — for example a
 * renamed or missing placeholder model — the dynamic import rejects, the page
 * above survives untouched, and the Real-life summary fallback takes over.
 * Resolves with the scene controller, or null when the scene fell back.
 */
async function bootstrapWorldScene(stage: HTMLElement): Promise<WorldSceneController | null> {
  try {
    const { mountWorldScene } = await import('./scene');
    const controller = mountWorldScene(stage, stage.querySelector('canvas') as HTMLCanvasElement);
    const outcome = await controller.whenReady;
    return outcome === 'ready' ? controller : null;
  } catch (error) {
    renderRealLifeSummaryFallback(stage, (error as Error)?.message ?? 'world module failed to load');
    return null;
  }
}
