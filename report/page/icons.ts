/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SectionName } from '../content/report.ts';
import { Html, html } from '../lib/html.ts';

const icon = (shapes: string, size = 24): Html =>
  new Html(
    `<svg class="icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true">${shapes}</svg>`,
  );

/** The arrow of every airport sign. It points up; CSS turns it. */
export const arrow = icon('<path d="M12 2.5 21 11.500 18.100 14.400 14 10.300V21.500H10V10.300L5.900 14.400 3 11.500Z"/>');

export const chevron = icon('<path d="m12 16.200-7-7L7.200 7l4.800 4.800L16.800 7 19 9.200Z"/>', 18);

export const halves = icon(
  '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 3v14a7 7 0 1 0 0-14Z"/>',
);

const grid = (columns: number, rows: number, size: number, step: number, skip: (i: number) => boolean) =>
  Array.from({ length: columns * rows }, (_, i) =>
    skip(i) ? '' : `<path d="M${2 + (i % columns) * step} ${2 + Math.floor(i / columns) * step}h${size}v${size}h-${size}z"/>`,
  ).join('');

/** What the reader will find: a small picture of the chart in each section. */
export const pictograms: Record<'overview' | SectionName, Html> = {
  // Wall of squares
  overview: icon(grid(4, 4, 4, 5.33, (i) => i % 4 === 3 && i !== 3)),
  // One bar in parts
  answered: icon('<path d="M2 8h8v8H2zM11.500 8h6v8h-6zM19 8h3v8h-3z"/>'),
  // Arrows
  priority: icon('<path d="M2 5h12V2l7 4.500-7 4.500V8H2zM22 16H12v-3l-7 4.500 7 4.500v-3h10z"/>'),
  // Tall bar in parts
  budget: icon('<path d="M2 4h4v16H2zM7.500 4H16v16H7.500zM17.500 4H22v16h-4.500z"/>'),
  // Line with stops
  adopting: icon(
    '<path d="M4.500 20.500 2.300 18.300 9 11.500l4 3L19.300 6 21.800 7.800 13.700 18.800 9.300 15.600z"/><circle cx="20" cy="5.500" r="3.500"/><circle cx="4" cy="18.700" r="3.300"/>',
  ),
  // Columns
  spend: icon('<path d="M3 15h4v7H3zM10 9h4v13h-4zM17 2h4v20h-4z"/>'),
  // Heatmap
  habit: icon(
    '<path d="M2 2h6v6H2z"/><path d="M9 2h6v6H9z" opacity=".6"/><path d="M16 2h6v6h-6z" opacity=".3"/><path d="M2 9h6v6H2z" opacity=".6"/><path d="M9 9h6v6H9z"/><path d="M16 9h6v6h-6z" opacity=".6"/><path d="M2 16h6v6H2z" opacity=".3"/><path d="M9 16h6v6H9z" opacity=".6"/><path d="M16 16h6v6h-6z" opacity=".3"/>',
  ),
  // Some squares of many
  trusting: icon(
    grid(4, 4, 4, 5.33, (i) => i > 4) +
      '<path fill="none" stroke="currentColor" stroke-width="1.200" d="M8 8h2.700v2.700H8zM13.300 8H16v2.700h-2.700zM18.700 8h2.700v2.700h-2.700zM2.700 13.300h2.700V16H2.700zM8 13.300h2.700V16H8zM13.300 13.300H16V16h-2.700zM18.700 13.300h2.700V16h-2.700zM2.700 18.700h2.700v2.700H2.700zM8 18.700h2.700v2.700H8zM13.300 18.700H16v2.700h-2.700zM18.700 18.700h2.700v2.700h-2.700z"/>',
  ),
  // Marks and a trend
  costing: icon(
    '<path d="M3.400 2 22 18.900 20.600 20.400 2 3.500z"/><circle cx="5" cy="10" r="2.200"/><circle cx="12" cy="6" r="2.200"/><circle cx="11" cy="15.500" r="2.200"/><circle cx="18" cy="11" r="2.200"/>',
  ),
  // Table
  looking: icon('<path d="M2 3h20v4H2zM2 9h9v3H2zM13 9h9v3h-9zM2 14h9v3H2zM13 14h9v3h-9zM2 19h9v3H2zM13 19h9v3h-9z"/>'),
};

/** The marks in the readiness chart, which its buttons repeat. */
export function shape(name: string): Html {
  const shapes: Record<string, string> = {
    circle: '<circle cx="8" cy="8" r="5.500"/>',
    square: '<path d="M3 3h10v10H3z"/>',
    triangle: '<path d="m8 2.200 6 10.600H2z"/>',
    diamond: '<path d="m8 1.500 6.500 6.500L8 14.500 1.500 8z"/>',
    ring: '<circle cx="8" cy="8" r="4.500" fill="none" stroke="currentColor" stroke-width="2"/>',
  };
  return html`<svg class="shape" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">${new Html(shapes[name])}</svg>`;
}
