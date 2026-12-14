import { DEFAULT_SECTION, SECTIONS } from './sections';

const COMPACT = window.matchMedia('(max-width: 767px)');

/** Section switching (hash-based, no page reload) and the compact-layout drawer. */
export function setupNav(root: HTMLElement): { closeDrawer: () => boolean } {
  const nav = root.querySelector<HTMLElement>('#nav')!;
  const backdrop = root.querySelector<HTMLElement>('#nav-backdrop')!;
  const openBtn = root.querySelector<HTMLButtonElement>('#nav-open')!;
  const closeBtn = root.querySelector<HTMLButtonElement>('#nav-close')!;
  const title = root.querySelector<HTMLElement>('#section-title')!;
  const workspace = root.querySelector<HTMLElement>('#workspace')!;

  const isOpen = () => nav.dataset.open === 'true';

  function setDrawer(open: boolean): void {
    nav.dataset.open = String(open);
    backdrop.hidden = !open;
    openBtn.setAttribute('aria-expanded', String(open));
    // On compact screens a closed drawer is off-screen: keep it out of Tab order too.
    nav.inert = COMPACT.matches && !open;
    if (open) nav.querySelector<HTMLElement>('a')?.focus();
  }

  function closeDrawer(): boolean {
    if (!isOpen()) return false;
    setDrawer(false);
    openBtn.focus();
    return true;
  }

  function show(key: string, moveFocus: boolean): void {
    const section = SECTIONS.find((s) => s.key === key) ?? DEFAULT_SECTION;
    root.querySelectorAll<HTMLElement>('[data-screen]').forEach((view) => {
      view.hidden = view.dataset.screen !== section.key;
    });
    root.querySelectorAll<HTMLElement>('[data-nav]').forEach((link) => {
      if (link.dataset.nav === section.key) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    title.textContent = section.label;
    document.title = `${section.label} · Spendly`;
    if (moveFocus) workspace.focus();
  }

  openBtn.addEventListener('click', () => setDrawer(true));
  closeBtn.addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);
  nav.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('[data-nav]') && COMPACT.matches) setDrawer(false);
  });
  COMPACT.addEventListener('change', () => setDrawer(false));
  window.addEventListener('hashchange', () => show(location.hash.slice(1), true));

  setDrawer(false);
  show(location.hash.slice(1), false);
  return { closeDrawer };
}
