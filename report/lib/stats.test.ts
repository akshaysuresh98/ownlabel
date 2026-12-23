/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { fitLine, partAt, ticks, valueAt } from './stats.ts';

test('fitLine finds an exact line', () => {
  const line = fitLine([1, 2, 5, 9].map((x) => ({ x, y: 200 - 1.5 * x })))!;
  assert.equal(line.slope.toFixed(6), '-1.500000');
  assert.equal(line.intercept.toFixed(6), '200.000000');
  assert.equal(line.r2.toFixed(6), '1.000000');
});

test('fitLine matches a known example', () => {
  // Anscombe's first set: y = 3 + 0.5x, with a fit of 0.67.
  const x = [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5];
  const y = [8.04, 6.95, 7.58, 8.81, 8.33, 9.96, 7.24, 4.26, 10.84, 4.82, 5.68];
  const line = fitLine(x.map((value, i) => ({ x: value, y: y[i] })))!;
  assert.deepEqual([line.slope.toFixed(2), line.intercept.toFixed(1), line.r2.toFixed(2)], ['0.50', '3.0', '0.67']);
});

test('fitLine has no line for one point, or for points above each other', () => {
  assert.equal(fitLine([]), null);
  assert.equal(fitLine([{ x: 1, y: 2 }]), null);
  assert.equal(fitLine([{ x: 1, y: 2 }, { x: 1, y: 9 }]), null);
});

test('valueAt reads between the points, and stops at the ends', () => {
  const points = [{ x: 2021, y: 20 }, { x: 2022, y: 30 }, { x: 2024, y: 50 }];
  assert.equal(valueAt(points, 2021.5), 25);
  assert.equal(valueAt(points, 2023), 40);
  assert.equal(valueAt(points, 2022), 30);
  assert.equal(valueAt(points, 2010), 20);
  assert.equal(valueAt(points, 2030), 50);
});

test('ticks are round numbers that reach past the highest value', () => {
  assert.deepEqual(ticks(1840), [0, 500, 1000, 1500, 2000]);
  assert.deepEqual(ticks(55), [0, 20, 40, 60]);
  assert.deepEqual(ticks(100), [0, 25, 50, 75, 100]);
  assert.ok(ticks(0).length >= 2);
});

test('partAt tells which part a square belongs to', () => {
  const kinds = Array.from({ length: 100 }, (_, i) => partAt([23, 41, 36], i));
  assert.deepEqual([0, 1, 2].map((kind) => kinds.filter((one) => one === kind).length), [23, 41, 36]);
  assert.equal(partAt([0, 50, 50], 0), 1);
  assert.equal(partAt([30, 30, 39], 99), 2);
});
