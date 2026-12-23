/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { adoption, milestones } from '../../content/data.ts';
import { adopting } from '../../content/report.ts';
import { percent } from '../../lib/format.ts';
import { ticks, valueAt } from '../../lib/stats.ts';
import { all, byId, draw, onWidth, prefersLessMotion } from '../dom.ts';
import { describe, resetMarks } from '../marks.ts';

const points = adoption.map(({ year, value }) => ({ x: year, y: value }));

/** A line for the shares, above a second one like a metro line, whose stops are the milestones. */
export function mountAdoption() {
  const host = byId('adoption-chart');
  const stops = all<HTMLDetailsElement>('#route details');
  const chart = draw('svg', { role: 'group', 'aria-label': adopting.figure.title, 'data-marks': '' });
  host.replaceChildren(chart);
  let place = (_year: number, _value: number) => ({ x: 0, y: 0 });
  let trend: SVGPathElement | null = null;
  let drawn = prefersLessMotion() ? 1 : 0;

  const redraw = (width: number) => {
    const height = host.clientHeight;
    const isNarrow = width < 480;
    const edge = { left: isNarrow ? 40 : 48, right: isNarrow ? 70 : 88, top: 40, bottom: 74 };
    const scale = ticks(Math.max(...points.map((point) => point.y)));
    const [firstYear, lastYear] = [points[0].x, points[points.length - 1].x];
    const highest = scale[scale.length - 1];
    place = (year, value) => ({
      x: edge.left + ((year - firstYear) / (lastYear - firstYear)) * (width - edge.left - edge.right),
      y: height - edge.bottom - (value / highest) * (height - edge.top - edge.bottom),
    });

    chart.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const base = place(firstYear, 0).y;
    const end = place(lastYear, 0).x;
    const line = points.map((point) => place(point.x, point.y));

    trend = draw('path', { class: 'trend', d: `M${line.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`, pathLength: 1 });
    const years = points.map((point, i) => {
      const { x, y } = line[i];
      const mark = draw(
        'g',
        { class: 'year', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, 'data-share': i / (points.length - 1) },
        draw('circle', { class: 'touch', r: 16 }),
        draw('circle', { class: 'dot', r: 6 }),
      );
      describe(mark, String(point.x), percent(point.y));
      return mark;
    });

    chart.replaceChildren(
      ...scale.slice(1).map((value) => {
        const { y } = place(firstYear, value);
        return draw(
          'g',
          { class: 'grid' },
          draw('line', { x1: 0, x2: width, y1: y, y2: y }),
          draw('text', { x: 0, y: y - 6 }, percent(value)),
        );
      }),
      draw('line', { class: 'route-line', x1: edge.left, x2: end, y1: base, y2: base }),
      ...points.map((point, i) => {
        // On the smallest phones only the first year is written in full.
        const isShort = i > 0 && (width - edge.left - edge.right) / (points.length - 1) < 42;
        return draw('text', { class: 'route-year', x: line[i].x, y: height - 12, 'text-anchor': 'middle' }, String(point.x).slice(isShort ? -2 : 0));
      }),
      trend,
      ...years,
      draw('g', { class: 'here' }, draw('line', {}), draw('circle', { r: 8 })),
      draw('text', { class: 'big', x: line[0].x, y: line[0].y - (isNarrow ? 34 : 20), 'data-share': 0 }, percent(points[0].y)),
      draw('text', { class: 'big', x: line[line.length - 1].x + 16, y: line[line.length - 1].y + 10, 'data-share': 1 }, percent(points[points.length - 1].y)),
      ...milestones.map((milestone, i) => {
        const { x } = place(milestone.at, 0);
        const same = milestones.slice(0, i).filter((other) => Math.abs(other.at - milestone.at) < 0.05).length;
        const stop = draw(
          'g',
          { class: 'stop-dot', transform: `translate(${x.toFixed(1)} ${base - same * 25})`, 'data-stop-dot': i },
          draw('circle', { class: 'touch', r: 13 }),
          draw('circle', { class: 'dot', r: 9 }),
        );
        stop.addEventListener('click', () => (stops[i].open = true));
        return stop;
      }),
    );
    resetMarks(chart);
    showDrawn();
    showStop();
  };

  /** Marks where the open milestone meets the line. */
  const showStop = () => {
    const open = stops.findIndex((stop) => stop.open);
    all('[data-stop-dot]', chart).forEach((dot, i) => dot.classList.toggle('is-here', i === open));
    const here = chart.querySelector<SVGGElement>('.here')!;
    here.classList.toggle('is-shown', open >= 0);
    if (open < 0) return;
    const { at } = milestones[open];
    const from = place(at, 0);
    const to = place(at, valueAt(points, at));
    const [line, dot] = [here.querySelector('line')!, here.querySelector('circle')!];
    for (const [name, value] of Object.entries({ x1: to.x, x2: to.x, y1: from.y, y2: to.y })) line.setAttribute(name, String(value));
    dot.setAttribute('cx', String(to.x));
    dot.setAttribute('cy', String(to.y));
  };

  /** The line grows as the reader scrolls to it. */
  const showDrawn = () => {
    if (trend) trend.style.strokeDashoffset = String(1 - drawn);
    for (const part of all<SVGElement>('[data-share]', chart)) {
      part.classList.toggle('is-ahead', Number(part.dataset.share) > drawn + 0.02);
    }
  };
  const follow = () => {
    if (drawn === 1) return;
    const { top } = host.getBoundingClientRect();
    const progress = (innerHeight * 0.8 - top) / (innerHeight * 0.45);
    const next = Math.max(drawn, Math.min(1, progress));
    if (next !== drawn) {
      drawn = next;
      showDrawn();
    }
  };
  addEventListener('scroll', () => requestAnimationFrame(follow), { passive: true });
  addEventListener('beforeprint', () => {
    drawn = 1;
    // Lower than on the screen, so that the milestones fit on the same page.
    host.style.setProperty('--height', '270px');
  });
  addEventListener('afterprint', () => host.style.removeProperty('--height'));

  stops.forEach((stop, i) => {
    stop.addEventListener('toggle', showStop);
    // The arrow keys go from stop to stop and open each one.
    stop.querySelector('summary')!.addEventListener('keydown', (event) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      const next = step && stops[i + step];
      if (!step) return;
      event.preventDefault();
      if (!next) return;
      next.open = true;
      next.querySelector('summary')!.focus();
    });
  });

  onWidth(host, redraw);
  follow();
}
