/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { brand } from '../brand.config.ts';
import { marketYears } from '../content/data.ts';
import { slug } from '../lib/format.ts';
import { toCsv } from '../lib/csv.ts';
import { all, prefersLessMotion } from './dom.ts';

/** Changes the order of some elements, and lets the reader see where each one goes. */
export function reorder(items: HTMLElement[], change: () => void) {
  const before = items.map((item) => item.getBoundingClientRect().top);
  change();
  if (prefersLessMotion()) return;
  items.forEach((item, i) => {
    const distance = before[i] - item.getBoundingClientRect().top;
    if (distance) {
      item.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], {
        duration: 480,
        easing: 'cubic-bezier(0.3, 0, 0, 1)',
      });
    }
  });
}

/** What a cell holds: the number behind it, or its words. */
const content = (cell: Element | undefined): string | number => {
  const value = cell?.getAttribute('data-value') ?? null;
  return value === null ? (cell?.textContent?.trim() ?? '') : Number(value);
};

function sortable(table: HTMLTableElement) {
  const heads = all<HTMLTableCellElement>('thead th', table);
  const body = table.tBodies[0];

  heads.forEach((head, column) => {
    head.querySelector('.sort')?.addEventListener('click', () => {
      const rows = [...body.rows];
      const isText = typeof content(rows[0]?.cells[column]) === 'string';
      const now = head.getAttribute('aria-sort');
      // Words start at A, numbers at the highest. A second click turns the order around.
      const up = now === 'none' ? isText : now === 'descending';
      for (const other of heads) if (other.hasAttribute('aria-sort')) other.setAttribute('aria-sort', 'none');
      head.setAttribute('aria-sort', up ? 'ascending' : 'descending');

      const compare = (a: string | number, b: string | number) =>
        typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), brand.locale);
      const sorted = [...rows].sort((a, b) => compare(content(a.cells[column]), content(b.cells[column])) * (up ? 1 : -1));
      reorder(rows, () => body.append(...sorted));
    });
  });
}

/** Everything the reader sees in a table, in the same order. A line chart in a row gives one column for each year. */
function read(table: HTMLTableElement): (string | number)[][] {
  const heads = all('thead th', table).map((head) => head.textContent!.trim());
  const rows = [...table.tBodies[0].rows].filter((row) => !row.hidden);
  if (!rows[0]?.dataset.trend) return [heads, ...rows.map((row) => [...row.cells].map(content))];
  return [
    [...heads.slice(0, -1), ...marketYears],
    ...rows.map((row) => [...[...row.cells].slice(0, -1).map(content), ...row.dataset.trend!.split(' ').map(Number)]),
  ];
}

export function download(table: HTMLTableElement, title: string) {
  // The first character tells Excel that the file is UTF-8.
  const file = new Blob(['\uFEFF', toCsv(read(table))], { type: 'text/csv;charset=utf-8' });
  const address = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = address;
  link.download = `${slug(brand.name)}-${slug(title)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 1000);
}

export function setUpTables() {
  for (const table of all<HTMLTableElement>('[data-sortable]')) sortable(table);
  for (const button of all<HTMLButtonElement>('[data-download]')) {
    button.addEventListener('click', () => {
      const table = button.closest('details, figure')!.querySelector('table')!;
      download(table, button.dataset.download!);
    });
  }
}
