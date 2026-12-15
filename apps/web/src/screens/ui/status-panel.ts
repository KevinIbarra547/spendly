import { CircleCheck, Inbox, LoaderCircle, TriangleAlert } from 'lucide';
import { createButton } from './button';
import { icon } from './icon';

/** The four states every async screen needs (A.18). */
export type StatusState =
  | { kind: 'loading'; message?: string }
  | { kind: 'empty'; title: string; message?: string; action?: HTMLElement }
  | { kind: 'error'; message: string; onRetry?: () => void; requestId?: string }
  | { kind: 'success'; message: string };

export function createStatusPanel(state: StatusState): HTMLDivElement {
  const panel = document.createElement('div');
  panel.className = 'flex flex-col items-start gap-3 p-6 rounded-card border border-border bg-surface text-text';
  panel.dataset.status = state.kind;

  const row = document.createElement('p');
  row.className = 'm-0 inline-flex items-center gap-2 font-semibold';

  switch (state.kind) {
    case 'loading': {
      panel.setAttribute('role', 'status');
      panel.setAttribute('aria-live', 'polite');
      const spinner = icon(LoaderCircle);
      spinner.classList.add('animate-spin', 'motion-reduce:animate-none');
      row.append(spinner, document.createTextNode(state.message ?? 'Loading…'));
      panel.append(row);
      break;
    }
    case 'empty': {
      row.append(icon(Inbox), document.createTextNode(state.title));
      panel.append(row);
      if (state.message) panel.append(textLine(state.message));
      if (state.action) panel.append(state.action);
      break;
    }
    case 'error': {
      panel.setAttribute('role', 'alert');
      panel.classList.replace('border-border', 'border-danger');
      row.classList.add('text-danger');
      row.append(icon(TriangleAlert), document.createTextNode(state.message));
      panel.append(row);
      if (state.onRetry) {
        panel.append(createButton({ label: 'Try again', variant: 'secondary', onClick: state.onRetry }));
      }
      if (state.requestId) panel.append(textLine(`Support code: ${state.requestId}`, 'text-sm text-muted'));
      break;
    }
    case 'success': {
      panel.setAttribute('role', 'status');
      panel.setAttribute('aria-live', 'polite');
      row.classList.add('text-success');
      row.append(icon(CircleCheck), document.createTextNode(state.message));
      panel.append(row);
      break;
    }
  }
  return panel;
}

function textLine(text: string, className = 'text-muted'): HTMLParagraphElement {
  const p = document.createElement('p');
  p.className = `m-0 ${className}`;
  p.textContent = text;
  return p;
}
