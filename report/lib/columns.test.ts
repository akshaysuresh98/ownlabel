/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { spending } from '../content/data.ts';
import { columns } from './columns.ts';
import { number, percent } from './format.ts';
import { sum } from './stats.ts';

const everything = spending.series.map((_, i) => i);
const last = spending.years.length - 1;

test('the columns are as high as their totals', () => {
  const { scale, years } = columns(everything, 'amount');
  years.forEach(({ height, heights, total }, i) => {
    assert.equal(total, number(sum(spending.years[i].values)));
    assert.equal(height.toFixed(6), sum(heights).toFixed(6));
    assert.ok(height <= 100);
  });
  assert.equal(scale[0].place, 0);
  assert.equal(scale[scale.length - 1].place, 100);
});

test('as shares, every column is full', () => {
  const { scale, years } = columns(everything, 'share');
  for (const { height } of years) assert.equal(height.toFixed(6), '100.000000');
  assert.deepEqual(scale.map(({ label }) => label), [0, 25, 50, 75, 100].map((share) => percent(share)));
});

test('a series that is off counts for nothing', () => {
  const { years } = columns([0], 'amount');
  assert.equal(years[last].total, number(spending.years[last].values[0]));
  assert.ok(years.every(({ heights }) => heights.slice(1).every((height) => height === 0)));
  assert.ok(!years[last].says.note.includes(spending.series[1]));
});

test('a series that starts later leaves the years before it empty', () => {
  const late = spending.series.length - 1;
  const { years } = columns([late], 'share');
  years.forEach(({ height }, i) => assert.equal(height, spending.years[i].values[late] ? 100 : 0));
});
