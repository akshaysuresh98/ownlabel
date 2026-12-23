/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pieces, plainText } from './plain-text';

const plain = (text: string) => plainText(text, () => true);

test('takes the Markdown out', () => {
  assert.equal(plain('**Harbour** grew, see [the file](https://example.com). `a_b`'), 'Harbour grew, see the file. a_b');
  assert.equal(plain('## Heading\n- one\n- two'), 'Heading\n• one\n• two');
});

test('keeps the inside of a code block and nothing of its fences', () => {
  assert.equal(plain('Like this:\n```sql\nSELECT 1\n```\nDone.'), 'Like this:\nSELECT 1\nDone.');
});

test('writes out a table that has to be text', () => {
  assert.equal(plain('Totals:\n| Branch | Sum |\n|---|---:|\n| Harbour | 12 |\n| Station | 9 |'), 'Totals:\nBranch, Sum\nHarbour, 12\nStation, 9');
});

test('finds the tables in a text', () => {
  assert.deepEqual(pieces('Before.\n\n| Branch | Sum |\n| :--- | ---: |\n| **Harbour** | 12 |\n| Station |\n\nAfter.'), [
    'Before.',
    { columns: ['Branch', 'Sum'], rows: [['**Harbour**', '12'], ['Station', '']] },
    'After.',
  ]);
  assert.deepEqual(pieces('No table | here'), ['No table | here']);
  assert.deepEqual(pieces('| not | a table |\nbecause the second line is text'), ['| not | a table |\nbecause the second line is text']);
  assert.deepEqual(pieces(''), []);
});

test('replaces characters that the typeface does not have', () => {
  assert.equal(plainText('12 → 14 😀', (character) => character.charCodeAt(0) < 128), '12 to 14 ');
  assert.throws(() => plainText('東京', (character) => character.charCodeAt(0) < 128), /letters that the PDF typeface/);
});
