/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { digits, fitTable, leftOut } from './paper';

const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0);
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('a small table fills the width in normal text', () => {
  const { widths, isSmall } = fitTable(['branch', 'change'], [['Harbour', '4,590'], ['Old Town', '-155']]);
  assert.equal(widths.length, 2);
  assert.equal(isSmall, false);
  near(sum(widths), 1);
  assert.ok(widths[0] > widths[1]);
});

test('a long text gets the most room and leaves the other words whole', () => {
  const note = 'The manager said that the numbers were late. '.repeat(5);
  const link = `https://example.com/${'x'.repeat(90)}`;
  const { widths, isSmall } = fitTable(['branch', 'link', 'note'], [['Branch 12', link, note]]);
  assert.equal(isSmall, false);
  near(sum(widths), 1);
  // "branch" has six letters, and there is room for about 84 across the paper.
  assert.ok(widths[0] * 84 > 6 && widths[0] < 0.2, String(widths[0]));
  assert.ok(widths[1] > 0.25 && widths[2] > 0.25, widths.join());
});

test('many columns get small text, and short texts still fit on one line', () => {
  const columns = Array.from({ length: 11 }, (_, i) => `month ${i}`);
  const { widths, isSmall } = fitTable(columns, [columns.map((_, i) => (i ? '1,000.5' : 'Region 20'))]);
  assert.equal(widths.length, 11);
  assert.equal(isSmall, true);
  near(sum(widths), 1);
  assert.ok(widths[0] * 124 >= 'Region 20'.length, String(widths[0] * 124));
});

test('columns that would break their numbers are left out', () => {
  const columns = Array.from({ length: 30 }, (_, i) => `month ${i}`);
  const { widths } = fitTable(columns, [columns.map(() => '1,234,567.89')]);
  assert.ok(widths.length >= 7 && widths.length < 12, String(widths.length));
  near(sum(widths), 1);
  assert.ok(widths.every((width) => width * 124 >= 12));
});

test('one column is always there', () => {
  assert.deepEqual(fitTable(['x'.repeat(400)], [['y'.repeat(4000)]]).widths, [1]);
  assert.deepEqual(fitTable([], []).widths, []);
});

test('says what is left out', () => {
  assert.equal(leftOut([20, 20], [5, 5]), '');
  assert.equal(leftOut([20, 45], [5, 5]), 'The first 20 of 45 rows.');
  assert.equal(leftOut([3, 3], [9, 15]), 'The first 9 of 15 columns.');
  assert.equal(leftOut([20, 945], [9, 15]), 'The first 20 of 945 rows and 9 of 15 columns.');
});

test('capitals and Chinese characters count for more than digits', () => {
  assert.equal(digits('1,234'), 5);
  assert.ok(digits('MWMW') > digits('1234'));
  assert.ok(digits('東京') > digits('ab'));
});
