/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dotMatrix } from './dots';

const draw = (text: string) => {
  const { width, height, dots } = dotMatrix(text)!;
  const rows = Array.from({ length: height }, () => Array(width).fill('.'));
  for (const [x, y] of dots) rows[y][x] = '#';
  return rows.map((row) => row.join(''));
};

test('letters are five dots wide with one between them', () => {
  assert.deepEqual(draw('Hi'), [
    '#...#...#..',
    '#...#......',
    '#...#..##..',
    '#####...#..',
    '#...#...#..',
    '#...#...#..',
    '#...#..###.',
  ]);
});

test('a name with a letter that has no dots is left to the normal typeface', () => {
  assert.equal(dotMatrix('Café'), null);
  assert.equal(dotMatrix('分析'), null);
  assert.equal(dotMatrix(''), null);
});
