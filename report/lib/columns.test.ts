/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import type { Spending } from '../content/data.ts';
import { columns } from './columns.ts';
import { number, percent } from './format.ts';
import { sum } from './stats.ts';

/** The test has its own numbers, because those in content/ change with every report. Ink starts late. */
const spending: Spending = {
  series: ['Pens', 'Paper', 'Ink'],
  years: [
    { year: '2024', values: [110, 60, 0] },
    { year: '2025', values: [240, 95, 0] },
    { year: '2026', values: [700, 300, 540], estimate: true },
  ],
};
const everything = [0, 1, 2];

test('the columns are as high as their totals', () => {
  const { scale, years } = columns(spending, everything, 'amount');
  years.forEach(({ height, heights, total }, i) => {
    assert.equal(total, number(sum(spending.years[i].values)));
    assert.equal(height.toFixed(6), sum(heights).toFixed(6));
    assert.ok(height > 0 && height <= 100);
  });
  assert.equal(scale[0].place, 0);
  assert.equal(scale[scale.length - 1].place, 100);
});

test('as shares, every column is full', () => {
  const { scale, years } = columns(spending, everything, 'share');
  for (const { height } of years) assert.equal(height.toFixed(6), '100.000000');
  assert.deepEqual(scale.map(({ label }) => label), [0, 25, 50, 75, 100].map((share) => percent(share)));
});

test('a series that is off counts for nothing', () => {
  const { years } = columns(spending, [0], 'amount');
  assert.equal(years[2].total, number(700));
  assert.ok(years.every(({ heights }) => heights.slice(1).every((height) => height === 0)));
  assert.ok(!years[2].says.note.includes('Paper'));
});

test('a series that starts later leaves the years before it empty', () => {
  const { years } = columns(spending, [2], 'share');
  assert.deepEqual(years.map(({ height }) => height), [0, 0, 100]);
});
