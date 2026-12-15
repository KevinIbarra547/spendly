import { fetchDashboard, MockDashboardError, type DashboardResponse, type MockScenario } from '../mocks/dashboard';
import { formatCents } from '../ui';
import { renderHome, renderHomeStatus, type HomeActions } from './home';

/**
 * Keeps one permanent "Home" heading (the shell labels the section with `view-home`) and
 * returns the area below it, which is the only part that changes between states. This way
 * the section keeps its accessible name in loading, error and success.
 */
function homeContent(section: HTMLElement): HTMLElement {
  let content = section.querySelector<HTMLElement>(':scope > [data-home-content]');
  if (!content) {
    const heading = document.createElement('h2');
    heading.id = 'view-home';
    heading.className = 'sr-only';
    heading.textContent = 'Home';
    content = document.createElement('div');
    content.dataset.homeContent = '';
    section.replaceChildren(heading, content);
    section.setAttribute('aria-labelledby', 'view-home');
  }
  return content;
}

/**
 * Loads the (mock) dashboard into the shell's Home section and the header pills.
 * Shows loading first, then success / empty, or error with Retry (A.18).
 */
export async function mountHome(
  section: HTMLElement,
  header: { wallet: HTMLElement | null; day: HTMLElement | null },
  actions: HomeActions,
  scenario: MockScenario = 'success',
): Promise<void> {
  const content = homeContent(section);
  renderHomeStatus(content, { kind: 'loading' });
  let data: DashboardResponse;
  try {
    data = await fetchDashboard(scenario);
  } catch (error) {
    renderHomeStatus(content, {
      kind: 'error',
      requestId: error instanceof MockDashboardError ? error.requestId : undefined,
      onRetry: () => void mountHome(section, header, actions, 'success'),
    });
    return;
  }
  renderHome(content, data, actions);
  if (header.wallet) header.wallet.textContent = formatCents(data.wallet.balanceCents);
  if (header.day) header.day.textContent = String(data.currentTurn);
}
