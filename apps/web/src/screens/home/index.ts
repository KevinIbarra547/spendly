import { fetchDashboard, MockDashboardError, type DashboardResponse, type MockScenario } from '../mocks/dashboard';
import { formatCents } from '../ui';
import { renderHome, renderHomeStatus, type HomeActions } from './home';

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
  renderHomeStatus(section, { kind: 'loading' });
  let data: DashboardResponse;
  try {
    data = await fetchDashboard(scenario);
  } catch (error) {
    renderHomeStatus(section, {
      kind: 'error',
      requestId: error instanceof MockDashboardError ? error.requestId : undefined,
      onRetry: () => void mountHome(section, header, actions, 'success'),
    });
    return;
  }
  renderHome(section, data, actions);
  if (header.wallet) header.wallet.textContent = formatCents(data.wallet.balanceCents);
  if (header.day) header.day.textContent = String(data.currentTurn);
}
