/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brand } from '../../brand.config';

// What is expected here is American, whatever the brand uses.
brand.locale = 'en-US';
const { fileName, formatCell, formatDate, formatNumber, formatShort, formatSize, formatTime } = await import('./format');

test('numbers are grouped, unless they name something', () => {
  assert.equal(formatCell(28251.456, 'revenue'), '28,251.46');
  assert.equal(formatCell(2026, 'year'), '2026');
  assert.equal(formatCell(10234, 'order_id'), '10234');
  assert.equal(formatNumber(0.01234), '0.0123');
  assert.deepEqual([formatCell(null), formatCell(true), formatCell('Old Town')], ['', 'Yes', 'Old Town']);
});

test('short forms', () => {
  assert.deepEqual([formatShort(950), formatShort(12_400), formatShort(-1_500_000)], ['950', '12.4K', '-1.5M']);
  assert.deepEqual([formatTime(5), formatTime(125)], ['0:05', '2:05']);
  assert.deepEqual([formatSize(900), formatSize(38_400), formatSize(1_048_576)], ['900 bytes', '38 KB', '1 MB']);
  assert.equal(formatDate('2026-03-30'), 'March 30, 2026');
  assert.equal(formatDate('last week'), 'last week');
});

test('file names are safe', () => {
  assert.equal(fileName('../Sales: Q1/2026'), 'Sales_Q1_2026');
  assert.equal(fileName('Umsätze'), 'Umsätze');
  assert.equal(fileName('???'), 'report');
});
