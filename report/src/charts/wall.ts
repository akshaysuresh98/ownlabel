/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type Group, adoption, wall } from '../../content/data.ts';
import { overview } from '../../content/report.ts';
import { number, percent } from '../../lib/format.ts';
import { sum } from '../../lib/stats.ts';
import { byId, draw, el, onChoice, onWidth, prefersLessMotion } from '../dom.ts';
import { describe, resetMarks } from '../marks.ts';

type View = 'all' | 'region' | 'size' | 'type';

interface Block extends Group {
  left: number;
  top: number;
  rows: number;
}

/** Room between two squares, as a share of the way from one to the next. */
const GAP = 0.2;
/** Height of the words above the squares. */
const WORDS = 58;

const inSquares = (count: number) => Math.round(count / wall.perSquare);
const everyone: Group = {
  name: overview.figure.views.all,
  count: sum(wall.region.map((group) => group.count)),
  yes: sum(wall.region.map((group) => group.yes)),
};

/** Finds a place for every group. Squares fill up column by column, so each group reads like a bar. */
function arrange(view: View, width: number): { blocks: Block[]; step: number; height: number } {
  const total = inSquares(everyone.count);
  const wanted = Math.min(Math.max(width * 0.165, 190), 290);
  const rows = Math.max(1, Math.round(wanted / Math.sqrt((width * wanted) / total)));
  const wholeStep = width / (Math.ceil(total / rows) - GAP);
  if (view === 'all') {
    return { blocks: [{ ...everyone, left: 0, top: WORDS, rows }], step: wholeStep, height: WORDS + (rows - GAP) * wholeStep };
  }

  // Next to each other, if even the smallest group leaves room for its name.
  const groups = wall[view];
  const columns = groups.map((group) => Math.ceil(inSquares(group.count) / rows));
  const between = 1.6;
  const step = width / (sum(columns) + between * (groups.length - 1) - GAP);
  if ((Math.min(...columns) - GAP) * step >= 124) {
    let left = 0;
    const blocks = groups.map((group, i) => {
      const block = { ...group, left, top: WORDS, rows };
      left += (columns[i] + between) * step;
      return block;
    });
    return { blocks, step, height: WORDS + (rows - GAP) * step };
  }

  // Otherwise in two columns, or below each other on a phone.
  const across = width >= 560 ? 2 : 1;
  const room = (width - (across - 1) * 40) / across;
  const perRow = Math.floor(room / wholeStep + GAP);
  let top = 0;
  const blocks: Block[] = [];
  for (let i = 0; i < groups.length; i += across) {
    const line = groups.slice(i, i + across).map((group, place) => ({
      ...group,
      left: place * (room + 40),
      top: top + WORDS,
      rows: Math.ceil(inSquares(group.count) / perRow),
    }));
    blocks.push(...line);
    top += WORDS + Math.max(...line.map((block) => block.rows)) * wholeStep + 20;
  }
  return { blocks, step: wholeStep, height: top - 20 };
}

export function mountWall() {
  const host = byId('wall');
  const squares = Array.from({ length: inSquares(everyone.count) }, () => draw('rect', { width: 1, height: 1 }));
  const drawing = draw('svg', { 'aria-hidden': 'true' }, ...squares);
  const layer = el('div', { class: 'wall-words', role: 'group', 'aria-label': overview.figure.title, 'data-marks': '' });
  host.replaceChildren(drawing, layer);

  let view: View = 'all';
  let found: string | null = null;
  let width = 0;

  const redraw = () => {
    const { blocks, step, height } = arrange(view, width);
    host.style.height = `${height}px`;
    let index = 0;

    layer.replaceChildren();
    for (const block of blocks) {
      const count = inSquares(block.count);
      const filled = inSquares(block.yes);
      const isAside = found !== null && found !== block.name;
      const columns = Math.ceil(count / block.rows);

      for (let i = 0; i < count && index < squares.length; i++, index++) {
        const x = block.left + Math.floor(i / block.rows) * step;
        const y = block.top + (i % block.rows) * step;
        const square = squares[index];
        square.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(step * (1 - GAP)).toFixed(2)})`;
        square.classList.toggle('is-open', i >= filled);
        square.classList.toggle('is-aside', isAside);
      }

      const share = percent((block.yes / block.count) * 100);
      const mark = el('div', {
        class: `wall-group${isAside ? ' is-aside' : ''}`,
        style: `left:${block.left}px;top:${block.top - WORDS}px;width:${(columns - GAP) * step}px;height:${WORDS + (block.rows - GAP) * step}px`,
      });
      describe(mark, block.name, share, overview.figure.describe(number(block.yes), number(block.count)));
      if (view === 'all') mark.append(...years(filled / block.rows, step));
      else mark.append(el('span', {}, block.name), el('b', {}, share));
      layer.append(mark);
    }
    resetMarks(layer);
  };

  /** Two small signs above the wall: where the squares ended in the first year, and where they end now. */
  const years = (end: number, step: number) => {
    // A survey that was held once has no years to compare.
    if (adoption.length < 2) return [];
    const [first, last] = [adoption[0], adoption[adoption.length - 1]];
    const sign = (place: number, { year, value }: (typeof adoption)[number], look: string) =>
      el('span', { class: `wall-year ${look}`, style: `left:${place * step}px` }, `${year} `, el('b', {}, percent(value)));
    // The first sign is to the left of its mark, or to the right of it if there is no room.
    const start = (inSquares(everyone.count) * first.value) / 100 / arrange('all', width).blocks[0].rows;
    return [sign(start, first, start * step < 124 ? 'is-first is-after' : 'is-first'), sign(end, last, 'is-last')];
  };

  /** Plays the years once when the page opens: the squares fill up from the first year to the last. */
  const play = () => {
    const sign = layer.querySelector<HTMLElement>('.wall-year.is-last');
    if (!sign || prefersLessMotion() || scrollY > innerHeight / 2) return;
    const { blocks, step } = arrange('all', width);
    const show = (i: number) => {
      if (view !== 'all' || !sign.isConnected) return;
      const { year, value } = adoption[i];
      const isLast = i === adoption.length - 1;
      const filled = isLast ? inSquares(everyone.yes) : Math.round((squares.length * value) / 100);
      squares.forEach((square, n) => square.classList.toggle('is-open', n >= filled));
      sign.style.left = `${(filled / blocks[0].rows) * step}px`;
      sign.firstChild!.textContent = `${year} `;
      sign.lastChild!.textContent = percent(value);
      if (!isLast) setTimeout(show, 300, i + 1);
    };
    show(0);
  };

  const pick = onChoice('wall', (value) => {
    [view, found] = [value as View, null];
    redraw();
  });
  for (const link of document.querySelectorAll<HTMLElement>('[data-find]')) {
    link.addEventListener('click', () => {
      pick('region');
      found = link.dataset.find!;
      redraw();
    });
  }

  const resize = (next: number) => {
    const isFirst = width === 0;
    width = next;
    // The squares jump to their places when the window changes, and travel when the reader regroups them.
    host.classList.add('is-still');
    redraw();
    if (isFirst) play();
    requestAnimationFrame(() => requestAnimationFrame(() => host.classList.remove('is-still')));
  };
  onWidth(host, resize, 654);
}
