/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type Shape, costs } from '../../content/data.ts';
import { costing } from '../../content/report.ts';
import { number, signed } from '../../lib/format.ts';
import { fitLine } from '../../lib/stats.ts';
import { all, byId, draw, onToggles, onWidth } from '../dom.ts';
import { describe, resetMarks } from '../marks.ts';

const marks = costs.flatMap(({ name, shape, points }) => points.map(([score, cost]) => ({ name, shape, x: score, y: cost })));

/** The same shapes as in the buttons, drawn around the middle. */
function drawShape(shape: Shape) {
  if (shape === 'square') return draw('path', { class: 'dot', d: 'M-5.500-5.500h11v11h-11z' });
  if (shape === 'triangle') return draw('path', { class: 'dot', d: 'M0-7 6.800 5.200H-6.800z' });
  if (shape === 'diamond') return draw('path', { class: 'dot', d: 'M0-7.500 7.500 0 0 7.500-7.500 0z' });
  return draw('circle', { class: shape === 'ring' ? 'dot is-ring' : 'dot', r: shape === 'ring' ? 5 : 6 });
}

/** The scale starts and ends at round numbers around the data. A cost of zero is not on it, and the labels say so. */
function range(values: number[], step: number) {
  const from = Math.floor(Math.min(...values) / step) * step;
  const to = Math.ceil(Math.max(...values) / step) * step;
  return Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
}

export function mountCosts() {
  const host = byId('costs-chart');
  const chart = draw('svg', { role: 'group', 'aria-label': costing.figure.title, 'data-marks': '' });
  host.replaceChildren(chart);
  const showTrend = byId<HTMLInputElement>('trend');
  const lowest = byId<HTMLInputElement>('lowest');
  let types = new Set(costs.map((type) => type.name));
  let width = 0;

  const redraw = () => {
    const height = host.clientHeight;
    const edge = { left: 4, right: 12, top: 44, bottom: 46 };
    const down = range(marks.map((mark) => mark.y), 40);
    const across = range([0, ...marks.map((mark) => mark.x)], 20);
    const x = (value: number) =>
      edge.left + 34 + ((value - across[0]) / (across[across.length - 1] - across[0])) * (width - edge.left - 34 - edge.right);
    const y = (value: number) =>
      height - edge.bottom - ((value - down[0]) / (down[down.length - 1] - down[0])) * (height - edge.top - edge.bottom);

    const isOn = (mark: (typeof marks)[number]) => types.has(mark.name) && mark.x >= Number(lowest.value);
    const shown = marks.filter(isOn);
    const line = fitLine(shown);
    const ends = [Math.min(...shown.map((mark) => mark.x)), Math.max(...shown.map((mark) => mark.x))];

    chart.setAttribute('viewBox', `0 0 ${width} ${height}`);
    chart.replaceChildren(
      ...down.map((value) =>
        draw(
          'g',
          { class: 'grid' },
          draw('line', { x1: 0, x2: width, y1: y(value), y2: y(value) }),
          draw('text', { x: 0, y: y(value) - 6 }, number(value)),
        ),
      ),
      ...across.map((value) =>
        draw('text', { class: 'tick', x: x(value), y: height - 22, 'text-anchor': 'middle' }, number(value)),
      ),
      draw('text', { class: 'axis', x: 0, y: 12 }, costing.figure.y),
      draw('text', { class: 'axis', x: width, y: height - 2, 'text-anchor': 'end' }, costing.figure.x),
    );
    if (line && showTrend.checked) {
      const at = (value: number) => y(line.slope * value + line.intercept);
      chart.append(draw('line', { class: 'fit', x1: x(ends[0]), y1: at(ends[0]), x2: x(ends[1]), y2: at(ends[1]) }));
    }
    for (const mark of [...marks].sort((a, b) => Number(isOn(a)) - Number(isOn(b)) || a.x - b.x)) {
      const on = isOn(mark);
      const node = draw(
        'g',
        { class: on ? 'mark' : 'mark is-off', transform: `translate(${x(mark.x).toFixed(1)} ${y(mark.y).toFixed(1)})`, 'data-type': mark.name },
        draw('circle', { class: 'touch', r: 14 }),
        drawShape(mark.shape),
      );
      if (on) describe(node, mark.name, costing.figure.describe(number(mark.x), number(mark.y)));
      chart.append(node);
    }
    resetMarks(chart);

    byId('slope').textContent = line ? signed(line.slope, 1) : '–';
    byId('fit').textContent = line ? number(line.r2, 2) : '–';
    byId('costs-none').hidden = line !== null;
  };

  onToggles(byId('cost-types'), (on) => {
    types = on;
    redraw();
  });
  // Pointing at a type brings its marks forward.
  for (const button of all<HTMLButtonElement>('#cost-types .choice')) {
    const point = (name: string) => () => {
      chart.classList.toggle('is-pointing', name !== '');
      for (const mark of all<SVGElement>('.mark', chart)) mark.classList.toggle('is-pointed', mark.dataset.type === name);
    };
    button.addEventListener('pointerenter', point(button.value));
    button.addEventListener('pointerleave', point(''));
  }
  lowest.addEventListener('input', () => {
    byId('lowest-label').textContent = costing.figure.lowest(number(Number(lowest.value)));
    redraw();
  });
  showTrend.addEventListener('change', redraw);
  onWidth(host, (next) => {
    width = next;
    redraw();
  });
}
