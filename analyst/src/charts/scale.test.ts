/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fit, labelStep, readSeries, runsAcross, scale, ticksFor, widthOf } from './scale';

test('ticks are round and cover the range', () => {
  assert.deepEqual(ticksFor(0, 28_251, 5), [0, 10_000, 20_000, 30_000]);
  assert.deepEqual(ticksFor(-2849, 4457, 4), [-4000, -2000, 0, 2000, 4000, 6000]);
  assert.deepEqual(ticksFor(0, 0.27, 3), [0, 0.1, 0.2, 0.3]);
  assert.deepEqual(ticksFor(5, 5, 4), [0, 2, 4, 6]);
  assert.deepEqual(ticksFor(0, 0, 2), [0, 0.5, 1]);
});

test('a scale turns values into pixels', () => {
  const y = scale([0, 10], [200, 0]);
  assert.deepEqual([y(0), y(5), y(10)], [200, 100, 0]);
  assert.equal(scale([3, 3], [0, 10])(3), 0);
});

test('labels are shortened and thinned to fit', () => {
  const long = 'A very long name for a product';
  assert.ok(widthOf(fit(long, 80)) <= 80);
  assert.match(fit(long, 80), /…$/);
  assert.equal(fit('Short', 80), 'Short');
  assert.equal(labelStep(['Jan', 'Feb', 'Mar'], 600), 1);
  assert.ok(labelStep(Array.from({ length: 100 }, () => '06 Jan'), 600) > 5);
});

test('reads the numbers by the names of their columns', () => {
  const data = { type: 'line' as const, x: 'week', y: ['b', 'a'], xlabel: '', ylabel: '', columns: ['a', 'week', 'b'], rows: [[1, 'W1', '2.5'], [null, 'W2', 'x']] };
  assert.deepEqual(readSeries(data), { labels: ['W1', 'W2'], series: [{ name: 'b', values: [2.5, null] }, { name: 'a', values: [1, null] }] });
});

test('bars run across for long names or many of them', () => {
  const bar = { type: 'bar' as const, x: '', y: [], xlabel: '', ylabel: '', columns: [], rows: [] };
  assert.equal(runsAcross(bar, ['A', 'B']), false);
  assert.equal(runsAcross(bar, ['A product with a name']), true);
  assert.equal(runsAcross(bar, Array(9).fill('A')), true);
  assert.equal(runsAcross({ ...bar, type: 'pie' }, ['A']), true);
});
