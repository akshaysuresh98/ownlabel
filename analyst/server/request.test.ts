/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readAnalyzeRequest, safeFileNames } from './request';
import { rememberEnvironment, startRun } from './runs';

const CLIENT = 'client-1234';
const file = { name: 'sales.csv', content: 'a,b\n1,2' };
const read = (body: object, clientId: string | null = CLIENT, buckets = new Set<string>()) =>
  readAnalyzeRequest({ question: 'Why?', files: [file], ...body }, clientId, buckets);

test('a complete request is accepted', () => {
  const request = read({ question: ' Why? ', datasetName: 'sales', generationId: 'run1', environmentId: '' });
  assert.deepEqual(request, {
    question: 'Why?',
    datasetName: 'sales',
    runId: 'run1',
    environmentId: undefined,
    inlineFiles: [file],
    cloudFiles: [],
  });
});

test('says what is missing', () => {
  assert.throws(() => read({ question: ' ' }), /Write a question/);
  assert.throws(() => read({}, null), /x-client-id/);
  assert.throws(() => read({ files: [] }), /at least one CSV/);
  assert.throws(() => read({ files: [{ name: 'a.csv', content: '  ' }, null, 3] }), /at least one CSV/);
  assert.throws(() => read({ files: [{ name: 'big.csv', content: 'x'.repeat(1.2 * 1024 * 1024) }] }), /big\.csv is over 1 MB/);
  assert.throws(() => read({ files: Array(21).fill(file) }), /at most 20/);
});

test('only the visitor who started a session can go on with it', () => {
  rememberEnvironment('env-1', CLIENT);
  assert.equal(read({ environmentId: 'env-1', files: undefined }).environmentId, 'env-1');
  assert.throws(() => read({ environmentId: 'env-1' }, 'someone-else'), { status: 401 });
  assert.throws(() => read({ environmentId: 'env-2' }), { status: 401 });
  assert.throws(() => read({ environmentId: { $ne: 1 } }), { status: 401 });
});

test('a run id cannot be taken over', () => {
  startRun('run-9', { clientId: 'someone-else', controller: new AbortController() });
  assert.throws(() => read({ generationId: 'run-9' }), { status: 409 });
  assert.equal(read({ generationId: '../x' }).runId, undefined);
});

test('Cloud Storage files are checked against the allowed buckets', () => {
  const files = [{ name: 'big.csv', gsUri: 'gs://my-bucket/big.csv' }];
  assert.deepEqual(read({ files }).cloudFiles, [{ name: 'big.csv', ref: { bucket: 'my-bucket', object: 'big.csv' } }]);
  assert.throws(() => read({ files }, CLIENT, new Set(['other'])), /does not read files from the bucket "my-bucket"/);
  assert.throws(() => read({ files: [{ name: 'x.csv', gsUri: 'http://x' }] }), /must start with gs:\/\//);
});

test('file names are made safe and stay apart', () => {
  assert.deepEqual(safeFileNames(['a b.csv', 'a_b.CSV', '../../etc/passwd', '..', '売上.csv', 'x.csv/']), [
    'a_b.csv',
    'a_b_2.csv',
    'passwd.csv',
    'dataset.csv',
    '__.csv',
    'x.csv',
  ]);
});
