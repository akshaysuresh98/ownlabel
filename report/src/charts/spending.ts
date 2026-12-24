/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { spending } from '../../content/data.ts';
import { spend } from '../../content/report.ts';
import { type Mode, columns } from '../../lib/columns.ts';
import { all, byId, el, onChoice, onToggles, prefersLessMotion } from '../dom.ts';
import { describe } from '../marks.ts';

export function mountSpending() {
  const chart = byId('spending-chart');
  const scaleLines = chart.querySelector('.columns-scale')!;
  const bars = all('.column', chart);
  const steps = all<HTMLButtonElement>('#steps .step');
  let on = spending.series.map((_, i) => i);
  let mode: Mode = 'amount';

  const redraw = () => {
    const { scale, years } = columns(spending, on, mode);
    scaleLines.replaceChildren(...scale.map(({ place, label }) => el('i', { style: `bottom:${place}%` }, el('span', {}, label))));
    bars.forEach((bar, i) => {
      const { height, heights, says, total } = years[i];
      describe(bar, says.title, says.value, says.note);
      const words = bar.querySelector<HTMLElement>('.column-total')!;
      words.textContent = total;
      words.style.bottom = `${height}%`;
      all('.column-part', bar).forEach((part, one) => (part.style.height = `${heights[one]}%`));
    });
    byId('spending-unit').textContent = spend.figure.unit[mode];
  };

  /** Each step of the story lights up its own series. */
  const goTo = (step: number) => {
    steps.forEach((button, i) => button.setAttribute('aria-pressed', String(i === step)));
    for (const bar of bars) {
      all('.column-part', bar).forEach((part, one) => part.classList.toggle('is-lit', spend.steps[step].series.includes(one)));
    }
  };

  onToggles(byId('spending-series'), (names) => {
    on = [...names].map(Number).sort();
    redraw();
  });
  onChoice('spending', (value) => {
    mode = value as Mode;
    redraw();
  });

  // Next to the chart, the step in the middle of the screen is the current one.
  const isBeside = window.matchMedia('(min-width: 1024px)');
  steps.forEach((step, i) =>
    step.addEventListener('click', () => {
      goTo(i);
      if (isBeside.matches) step.scrollIntoView({ block: 'center', behavior: prefersLessMotion() ? 'auto' : 'smooth' });
    }),
  );
  const watcher = new IntersectionObserver(
    (changes) => {
      for (const { isIntersecting, target } of changes) {
        if (isIntersecting && isBeside.matches) goTo(steps.indexOf(target as HTMLButtonElement));
      }
    },
    { rootMargin: '-50% 0px -49% 0px' },
  );
  for (const step of steps) watcher.observe(step);
  addEventListener('beforeprint', () => goTo(steps.length - 1));
}
