import { createElement, type IconNode } from 'lucide';

/** Renders a Lucide icon as a decorative SVG. Meaning always comes from visible text next to it. */
export function icon(node: IconNode, size = 20): SVGElement {
  const svg = createElement(node);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  return svg;
}
