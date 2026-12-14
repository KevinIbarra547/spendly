import '../../styles.css';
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
}
