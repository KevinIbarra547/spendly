/**
 * AI Coach panel (SPEC AC1, A.18): closed by default, opens only when the player clicks,
 * never opens by itself. Side panel on tablet/desktop, bottom sheet on compact screens.
 * Placeholder only: no chat and no buttons that change money, prices, stock or game state.
 */
export function setupCoach(root: HTMLElement): { closeCoach: () => boolean } {
  const panel = root.querySelector<HTMLElement>('#coach')!;
  const openBtn = root.querySelector<HTMLButtonElement>('#coach-open')!;
  const closeBtn = root.querySelector<HTMLButtonElement>('#coach-close')!;

  function setOpen(open: boolean): void {
    panel.hidden = !open;
    openBtn.setAttribute('aria-expanded', String(open));
  }

  function closeCoach(): boolean {
    if (panel.hidden) return false;
    setOpen(false);
    openBtn.focus();
    return true;
  }

  openBtn.addEventListener('click', () => {
    if (panel.hidden) {
      setOpen(true);
      closeBtn.focus();
    } else {
      closeCoach();
    }
  });
  closeBtn.addEventListener('click', closeCoach);

  setOpen(false);
  return { closeCoach };
}
