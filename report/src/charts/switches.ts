/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The controls of the charts that are already in the page. */

import { budgets, markets, trust } from '../../content/data.ts';
import { budget, habit, looking } from '../../content/report.ts';
import { number, percent, signed } from '../../lib/format.ts';
import { partAt } from '../../lib/stats.ts';
import { all, byId, onChoice, prefersLessMotion } from '../dom.ts';
import { describe } from '../marks.ts';
import { download, reorder } from '../tables.ts';

export function mountPriorities() {
  const rows = all('.arrow-row');
  const value = (row: HTMLElement) => ({ from: Number(row.dataset.from), to: Number(row.dataset.to) });
  onChoice('priorities', (sort) => {
    const rank = (row: HTMLElement) => {
      const { from, to } = value(row);
      return sort === 'from' ? from : sort === 'to' ? to : to - from;
    };
    const sorted = [...rows].sort((a, b) => rank(b) - rank(a));
    reorder(rows, () => rows[0].parentElement!.append(...sorted));
  });
}

export function mountBudgets() {
  const parts = all('#budgets .part');
  const [everywhere] = budgets.groups;
  const { difference, noDifference } = budget.figure;

  onChoice('budgets', (name) => {
    const group = budgets.groups.find((one) => one.name === name)!;
    parts.forEach((part, i) => {
      const share = group.values[i];
      const points = share - everywhere.values[i];
      const note = group === everywhere ? '' : points ? difference(signed(points)) : noDifference;
      part.style.setProperty('--share', String(share));
      part.style.setProperty('--letters', String(percent(share).length));
      describe(part, budgets.parts[i], percent(share), note);
      roll(part.querySelector('.part-share')!, share, percent);
    });
    byId('budgets-live').textContent =
      `${name}: ${budgets.parts.map((part, i) => `${part} ${percent(group.values[i])}`).join(', ')}`;
  });
}

const rolling = new WeakMap<Element, number>();

/** Counts from the number that is there to the next one. */
function roll(node: Element, to: number, write: (value: number) => string) {
  cancelAnimationFrame(rolling.get(node) ?? 0);
  const from = parseInt(node.textContent!.replace(/\D/g, ''), 10);
  if (prefersLessMotion() || from === to) {
    node.textContent = write(to);
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const progress = Math.min(1, Math.max(0, now - start) / 450);
    node.textContent = write(Math.round(from + (to - from) * (1 - (1 - progress) ** 3)));
    if (progress < 1) rolling.set(node, requestAnimationFrame(step));
  };
  rolling.set(node, requestAnimationFrame(step));
}

export function mountHabits() {
  const slider = byId<HTMLInputElement>('fade');
  const cells = all('#habits td');
  const update = () => {
    const limit = Number(slider.value);
    let count = 0;
    for (const cell of cells) {
      const fades = Number(cell.dataset.value) < limit;
      cell.classList.toggle('is-faded', fades);
      if (!fades) count++;
    }
    byId('fade-label').textContent = habit.figure.fade(percent(limit));
    byId('fade-count').textContent = habit.figure.count(number(count), number(cells.length));
  };
  slider.addEventListener('input', update);
  update();

  // Shows which row and column a value belongs to.
  const table = document.querySelector<HTMLTableElement>('#habits table')!;
  const mark = (cell: HTMLTableCellElement | null) => {
    for (const one of all('.is-line', table)) one.classList.remove('is-line');
    if (!cell || cell.tagName !== 'TD') return;
    (cell.parentElement as HTMLTableRowElement).cells[0].classList.add('is-line');
    table.tHead!.rows[0].cells[cell.cellIndex].classList.add('is-line');
  };
  const cellAt = (event: Event) => (event.target as Element).closest('td');
  table.addEventListener('pointerover', (event) => mark(cellAt(event)));
  table.addEventListener('pointerleave', () => mark(null));
  table.addEventListener('focusin', (event) => mark(cellAt(event)));
  table.addEventListener('focusout', () => mark(null));
}

export function mountTrust() {
  const squares = all('[data-waffle] i');
  const counts = all('#trust [data-part]');
  const verified = document.querySelector('[data-verified]')!;
  onChoice('trust', (name) => {
    const { values } = trust.groups.find((one) => one.name === name)!;
    squares.forEach((square, i) => {
      square.style.transitionDelay = `${i * 4}ms`;
      square.className = `is-${partAt(values, i)}`;
    });
    counts.forEach((count, i) => (count.textContent = number(values[i])));
    roll(verified, values[0], number);
    byId('trust-live').textContent = `${name}: ${trust.parts.map((part, i) => `${part} ${number(values[i])}`).join(', ')}`;
  });
}

export function mountOpinions() {
  const rows = all('.opinion');
  onChoice('opinions', (sort) => {
    const sorted = [...rows].sort((a, b) =>
      sort === 'agree'
        ? Number(b.dataset.agree) - Number(a.dataset.agree)
        : Number(a.dataset.order) - Number(b.dataset.order),
    );
    reorder(rows, () => rows[0].parentElement!.append(...sorted));
  });
}

export function mountMarkets() {
  const table = byId<HTMLTableElement>('markets');
  const search = byId<HTMLInputElement>('market-search');
  const none = byId('market-none');
  const plain = (text: string) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let region = '';

  const filter = () => {
    const wanted = plain(search.value.trim());
    let shown = 0;
    for (const row of table.tBodies[0].rows) {
      const isMatch = (!region || row.dataset.region === region) && plain(row.dataset.name!).includes(wanted);
      row.hidden = !isMatch;
      if (isMatch) shown++;
    }
    byId('market-count').textContent = looking.markets.count(number(shown), number(markets.length));
    table.parentElement!.hidden = shown === 0;
    none.hidden = shown > 0;
    byId<HTMLButtonElement>('market-download').disabled = shown === 0;
  };

  const pick = onChoice('markets', (value) => {
    region = value;
    filter();
  });
  search.addEventListener('input', filter);
  none.querySelector('button')!.addEventListener('click', () => {
    search.value = '';
    pick('');
    search.focus();
  });
  byId('market-download').addEventListener('click', () => download(table, looking.markets.table));
}
