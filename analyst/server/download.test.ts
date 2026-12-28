/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { readCloudFile } from './download';

const ref = { bucket: 'my-bucket', object: 'big.csv' };
const read = (maxBytes: number) => readCloudFile(ref, new AbortController().signal, maxBytes);

/** Cloud Storage answers with this, whatever it is asked. */
const answerWith = (t: TestContext, body: BodyInit, headers = {}) => t.mock.method(globalThis, 'fetch', async () => new Response(body, { headers }));

test('a file that fits comes back whole', async (t) => {
  answerWith(t, 'a,b\n1,2');
  assert.equal((await read(100)).toString(), 'a,b\n1,2');
});

test('a file that says it is too large is not read at all', async (t) => {
  answerWith(t, 'a,b', { 'content-length': String(5 * 1024 * 1024) });
  await assert.rejects(read(1024 * 1024), { message: 'gs://my-bucket/big.csv is over 1 MB, which is too large for this server.', status: 413 });
});

test('a file that unpacks to more than it said is stopped on the way', async (t) => {
  // What arrives here has been unpacked, and content-length has the size from before.
  const packed = gzipSync(Buffer.alloc(50 * 1024 * 1024));
  let unpacked = 0;
  const count = new TransformStream<Uint8Array, Uint8Array>({
    transform(part, out) {
      unpacked += part.length;
      out.enqueue(part);
    },
  });
  const body = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')).pipeThrough(count);
  answerWith(t, body, { 'content-length': String(packed.length) });
  await assert.rejects(read(1024 * 1024), { status: 413 });
  assert.ok(unpacked < 10 * 1024 * 1024, `it unpacked ${unpacked} bytes`);
});
