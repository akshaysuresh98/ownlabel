/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { labels, report } from '../content/report.ts';
import { number, percent, signed } from '../lib/format.ts';
import { type Html, html } from '../lib/html.ts';
import { arrow } from './icons.ts';

export interface Column {
  label: string;
  as?: 'number' | 'percent' | 'signed';
  digits?: number;
}

export interface Table {
  columns: Column[];
  rows: (string | number)[][];
}

export function cell(value: string | number, { as, digits }: Column): Html {
  if (typeof value === 'string') return html`<td>${value}</td>`;
  const text = as === 'percent' ? percent(value, digits) : as === 'signed' ? signed(value, digits) : number(value, digits);
  return html`<td class="is-number" data-value="${value}">${text}</td>`;
}

export const table = ({ columns, rows }: Table): Html => html`<table>
  <thead><tr>${columns.map((c) => html`<th scope="col" class="${c.as && 'is-number'}">${c.label}</th>`)}</tr></thead>
  <tbody>${rows.map(
    ([name, ...values]) => html`<tr><th scope="row">${name}</th>${values.map((v, i) => cell(v, columns[i + 1]))}</tr>`,
  )}</tbody>
</table>`;

/** A column heading that sorts its table. The page's script does the sorting. */
export const sortHead = (label: string, options: { number?: boolean; sorted?: 'ascending' | 'descending' } = {}): Html =>
  html`<th scope="col" class="${options.number && 'is-number'}" aria-sort="${options.sorted ?? 'none'}"><button
    type="button" class="sort">${label}${arrow}</button></th>`;

/** Buttons of which one is chosen. */
export const choices = (options: {
  name: string;
  label: string;
  values: Record<string, string>;
  chosen: string;
}): Html => html`<div class="choices" role="group" aria-label="${options.label}" data-choices="${options.name}">
  <span class="choices-label" aria-hidden="true">${options.label}</span>
  ${Object.entries(options.values).map(
    ([value, label]) => html`<button type="button" class="choice" value="${value}" aria-pressed="${String(value === options.chosen)}">${label}</button>`,
  )}
</div>`;

/** What a mark says, for the tooltip and for screen readers. */
export const says = (title: string, value: string, note = ''): Html =>
  html`role="img" aria-label="${title}: ${value}${note && `, ${note.replaceAll('\n', ', ')}`}" data-tip="${title}" data-tip-value="${value}" data-tip-note="${note}"`;

/** A chart with its title, its controls, and the same numbers as a table, unless the chart is a table. */
export const figure = (options: {
  id: string;
  title: string;
  unit: string | Html;
  controls?: Html | Html[];
  chart: Html;
  table?: Table;
}): Html => html`<figure class="figure" id="${options.id}">
  <figcaption>
    <h3>${options.title}</h3>
    <p class="unit">${options.unit}</p>
  </figcaption>
  ${options.controls && html`<div class="controls">${options.controls}</div>`}
  ${options.chart}
  <div class="figure-foot">
    ${
      options.table
        ? html`<details class="as-table">
      <summary>${labels.table}</summary>
      <div class="table-scroll" tabindex="0" role="region" aria-label="${options.title}">${table(options.table)}</div>
      <button type="button" class="button" data-download="${options.title}">${labels.download}</button>
    </details>`
        : html`<button type="button" class="button" data-download="${options.title}">${labels.download}</button>`
    }
    <p class="source">${report.source}</p>
  </div>
</figure>`;
