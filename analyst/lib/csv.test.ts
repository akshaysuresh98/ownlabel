/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeText, isDate, isNumeric, parseCsv, splitCells } from './csv';

test('quoted cells can hold commas, line breaks and quotes', () => {
  assert.deepEqual(splitCells('a,b\r\n"1, or 2","two\nlines"\n"say ""hi""",\n', ','), [
    ['a', 'b'],
    ['1, or 2', 'two\nlines'],
    ['say "hi"', ''],
  ]);
});

test('empty lines are skipped, and a quote inside a word is just a quote', () => {
  assert.deepEqual(splitCells('a\n\n5" pipe\n  \n', ','), [['a'], ['5" pipe']]);
});

test('finds the separator, and is not fooled by commas in the text', () => {
  assert.deepEqual(parseCsv('name;price\nBolt, small;1,5\nNut;2,5').rows, [['Bolt, small', '1,5'], ['Nut', '2,5']]);
  assert.equal(parseCsv('a\tb\tc\n1\t2\t3').columns.length, 3);
  assert.equal(parseCsv('just one column\nx').columns.length, 1);
});

test('describes each column', () => {
  const { columns, rows } = parseCsv('\uFEFFday,branch,sold,note,\n2025-01-06,Harbour,"1,200",,x\n2025-01-07,Station,n/a,,x\n2025-01-08,Harbour,90');
  assert.equal(rows.length, 3);
  assert.deepEqual(columns, [
    { name: 'day', type: 'date', blanks: 0, distinct: 3 },
    { name: 'branch', type: 'text', blanks: 0, distinct: 2 },
    { name: 'sold', type: 'number', blanks: 1, distinct: 2 },
    { name: 'note', type: 'empty', blanks: 3, distinct: 0 },
    { name: 'Column 5', type: 'text', blanks: 1, distinct: 1 },
  ]);
});

test('knows a number and a date when it sees one', () => {
  for (const value of ['0', '-3.5', '$1,299.00', '₹45', '12%', '(300)', '1e6', '.5']) assert.ok(isNumeric(value), value);
  for (const value of ['', 'A12', '1.2.3', '12 Main St', '555-0199']) assert.ok(!isNumeric(value), value);
  for (const value of ['2025-01-06', '2025/1/6 10:30', '06/01/2025', '6 Jan 2025', 'Jan-25', 'March 2025', '2025-01']) assert.ok(isDate(value), value);
  for (const value of ['2025', 'Janet', 'Marble 12', '1-2']) assert.ok(!isDate(value), value);
});

test('an empty file has no columns', () => {
  assert.deepEqual(parseCsv(''), { columns: [], rows: [] });
  assert.deepEqual(parseCsv('\n\n'), { columns: [], rows: [] });
});

test('text is read in the encoding it was saved in', () => {
  const bytes = (...values: number[]) => new Uint8Array(values).buffer;
  assert.equal(decodeText(new TextEncoder().encode('café ₹').buffer as ArrayBuffer), 'café ₹');
  assert.equal(decodeText(bytes(0x63, 0x61, 0x66, 0xe9)), 'café');
  assert.equal(decodeText(bytes(0xff, 0xfe, 0x61, 0x00)), 'a');
});
