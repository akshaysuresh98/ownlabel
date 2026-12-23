/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nameOfData, readCloudAddress, readFiles } from './files';

const file = (name: string, content = 'a,b\n1,2') => new File([content], name);

test('files are added by name, and the others are explained', async () => {
  const first = await readFiles([file('sales.csv'), file('old.tsv', 'a\tb\n1\t2')], []);
  assert.deepEqual(first.files.map(({ name, table }) => [name, table!.columns.length]), [['sales.csv', 2], ['old.csv', 2]]);
  const second = await readFiles([file('sales.csv', 'a,b,c\n1,2,3'), file('book.xlsx'), file('photo.png'), file('empty.csv', 'a,b'), file('big.csv', 'a'.repeat(1_100_000))], first.files);
  assert.deepEqual(second.files.map(({ table }) => table!.columns.length), [3, 2]);
  assert.deepEqual(second.problems.map((problem) => problem.split('.')[0]), ['book', 'photo', 'empty', 'big']);
  assert.match(second.problems[0], /save the sheet as CSV/);
  assert.match(second.problems[3], /1[.,]1.MB.*Google Cloud Storage/);
});

test('no more than 20 files', async () => {
  const { files, problems } = await readFiles(Array.from({ length: 22 }, (_, i) => file(`${i}.csv`)), []);
  assert.equal(files.length, 20);
  assert.match(problems[0], /last 2 were left out/);
});

test('reads an address in Cloud Storage', () => {
  assert.deepEqual(readCloudAddress(' gs://bucket/a/sales.csv '), { name: 'sales.csv', gsUri: 'gs://bucket/a/sales.csv' });
  assert.deepEqual(readCloudAddress('gs://bucket/export'), { name: 'export.csv', gsUri: 'gs://bucket/export' });
  for (const address of ['', 'sales.csv', 'https://bucket/a.csv', 'gs://bucket', 'gs://bucket/folder/']) assert.equal(typeof readCloudAddress(address), 'string', address);
});

test('names the data', () => {
  assert.equal(nameOfData([{ name: 'sales.csv' }]), 'sales');
  assert.equal(nameOfData([{ name: 'a.csv' }, { name: 'b.csv' }]), '2 files');
});
