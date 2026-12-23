/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brand } from '../brand.config';

// What is expected here is American, whatever the brand uses.
Object.assign(brand, { locale: 'en-US', currency: 'USD' });
const { formatDate, formatMoney } = await import('./format');

test('cents are shown when there are any', () => {
  assert.deepEqual([429, 1099, 4.5, 0].map(formatMoney), ['$429', '$1,099', '$4.50', '$0']);
});

test('a date is the same day everywhere', () => {
  assert.equal(formatDate('2025-04-12'), 'April 12, 2025');
});
