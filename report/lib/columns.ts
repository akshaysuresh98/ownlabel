/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { spending } from '../content/data.ts';
import { spend } from '../content/report.ts';
import { number, percent, signed } from './format.ts';
import { sum, ticks } from './stats.ts';

export type Mode = 'amount' | 'share';

/** What the spending chart shows when these series are on. Heights are in percent of the whole chart. */
export function columns(on: number[], mode: Mode) {
  const { series, years } = spending;
  const totals = years.map(({ values }) => sum(on.map((i) => values[i])));
  const scale = mode === 'share' ? [0, 25, 50, 75, 100] : ticks(Math.max(...totals));
  const top = scale[scale.length - 1];
  const { amount, change, estimate } = spend.figure;

  return {
    scale: scale.map((value) => ({
      place: (value / top) * 100,
      label: mode === 'share' ? percent(value) : number(value),
    })),
    years: years.map(({ year, values, estimate: isEstimate }, i) => {
      const total = totals[i];
      const before = totals[i - 1];
      const heights = values.map((value, one) => {
        if (!on.includes(one) || !total) return 0;
        return mode === 'share' ? (value / total) * 100 : (value / top) * 100;
      });
      const parts = on
        .filter((one) => values[one] > 0)
        .map((one) => {
          const share = mode === 'share' ? percent((values[one] / total) * 100) : amount(number(values[one]));
          return `${series[one]} ${share}`;
        });
      return {
        year,
        isEstimate: Boolean(isEstimate),
        heights,
        height: sum(heights),
        total: number(total),
        says: {
          title: isEstimate ? `${year} (${estimate})` : year,
          value: amount(number(total)),
          note: [...parts, before ? change(signed((total / before - 1) * 100, 1) + percentSign) : ''].filter(Boolean).join('\n'),
        },
      };
    }),
  };
}

/** The locale's own percent sign, with a space where that is the custom. */
const percentSign = percent(1).replace(/^1/, '');
