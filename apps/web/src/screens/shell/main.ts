import '../../styles.css';
import { mountHome } from '../home';
import { scenarioFromUrl } from '../mocks/dashboard';
import { setupCoach } from './coach';
import { renderShell } from './layout';
import { setupNav } from './nav';
import { setupPathToggle } from './path';

const root = document.getElementById('app-shell');
if (root) {
  renderShell(root);
  const { closeDrawer } = setupNav(root);
  const { closeCoach } = setupCoach(root);
  setupPathToggle(root);

  // Esc closes the drawer first, then the Coach.
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !closeDrawer()) closeCoach();
  });

  // Home screen (card #95) from the MOCK dashboard; `?mock=empty|error|loading` shows other states.
  const homeSection = root.querySelector<HTMLElement>('[data-screen="home"]');
  if (homeSection) {
    void mountHome(
      homeSection,
      { wallet: root.querySelector('#header-wallet'), day: root.querySelector('#header-day') },
      { openCoach: () => root.querySelector<HTMLButtonElement>('#coach-open')?.click() },
      scenarioFromUrl(location.search),
    );
  }
}
