/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readTar } from './tar';

function entry(name: string, content: string, { type = '0', prefix = '' } = {}): Buffer {
  const header = Buffer.alloc(512);
  header.write(name, 0);
  header.write(content.length.toString(8).padStart(11, '0'), 124);
  header.write(type, 156);
  header.write('ustar\0' + '00', 257);
  header.write(prefix, 345);
  const body = Buffer.alloc(Math.ceil(content.length / 512) * 512);
  body.write(content);
  return Buffer.concat([header, body]);
}

const END = Buffer.alloc(1024);

test('reads files of any length, one after another', () => {
  const long = 'x'.repeat(1300);
  const files = readTar(Buffer.concat([entry('./a.csv', 'a,b\n1,2\n'), entry('charts/b.png', long), END]));
  assert.deepEqual([...files.keys()], ['./a.csv', 'charts/b.png']);
  assert.equal(files.get('./a.csv')?.toString(), 'a,b\n1,2\n');
  assert.equal(files.get('charts/b.png')?.toString(), long);
});

test('leaves out folders and links, and joins split paths', () => {
  const files = readTar(
    Buffer.concat([
      entry('data/', '', { type: '5' }),
      entry('link', '', { type: '2' }),
      entry('report.json', '{}', { prefix: 'very/long/workspace/data' }),
      END,
    ]),
  );
  assert.deepEqual([...files.keys()], ['very/long/workspace/data/report.json']);
});

test('stops at the end of a file that was cut short', () => {
  const whole = Buffer.concat([entry('a.txt', 'hello'), entry('b.txt', 'x'.repeat(2000)), END]);
  assert.deepEqual([...readTar(whole.subarray(0, 1024 + 512 + 700)).keys()], ['a.txt']);
  assert.equal(readTar(Buffer.from('not a tar')).size, 0);
});
