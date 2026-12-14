/**
 * Game path / Real-life path switch. Changes the look only (theme tokens via data-path
 * on <html>); rules and numbers are the same on both paths (SPEC A.18).
 */
export function setupPathToggle(root: HTMLElement): void {
  const buttons = root.querySelectorAll<HTMLButtonElement>('[data-path-option]');

  function select(path: string): void {
    if (path === 'game') document.documentElement.dataset.path = 'game';
    else delete document.documentElement.dataset.path;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pathOption === path)));
  }

  buttons.forEach((b) => b.addEventListener('click', () => select(b.dataset.pathOption ?? 'real-life')));
  select('real-life');
}
