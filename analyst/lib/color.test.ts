/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, difference, mix, parseHex, readableOn } from './color';

test('reads short and long hex colours', () => {
  assert.deepEqual(parseHex('#fff'), [255, 255, 255]);
  assert.deepEqual(parseHex('#15256B'), [21, 37, 107]);
});

test('explains a colour it cannot read', () => {
  assert.throws(() => parseHex('navy'), /"navy" is not a colour/);
});

test('contrast matches the WCAG reference values and ignores order', () => {
  assert.equal(contrast('#000000', '#ffffff').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48');
  assert.equal(contrast('#123456', '#fedcba'), contrast('#fedcba', '#123456'));
});

test('mix blends by share', () => {
  assert.equal(mix('#000000', '#ffffff', 1), '#000000');
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
});

test('readableOn picks the stronger of two inks', () => {
  assert.equal(readableOn('#F7C325', ['#15256B', '#FFFFFF']), '#15256B');
  assert.equal(readableOn('#1E7D4B', ['#15256B', '#FFFFFF']), '#FFFFFF');
});

test('difference is zero for the same colour and large for black and white', () => {
  assert.equal(difference('#106C3E', '#106C3E'), 0);
  assert.ok(Math.abs(difference('#000000', '#FFFFFF') - 100) < 0.1);
  assert.ok(difference('#106C3E', '#117040') < 3);
});
