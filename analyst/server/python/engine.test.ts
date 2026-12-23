/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readReport } from '../../lib/report';
import { promptFor, shorten } from './engine';

const job = { question: 'Which branch earns most?', datasetName: 'sales' };

test('the first prompt holds the question and what is in the files', () => {
  assert.equal(promptFor(job, '3 columns', null), '# The question\n\nWhich branch earns most?\n\n# The files of the dataset "sales"\n\n3 columns');
});

test('a follow-up also holds the findings so far', () => {
  const earlier = readReport({
    question: 'What sells best?',
    title: 'Bread leads',
    executive_summary: 'Bread sells best.',
    insights: [{ title: 'Bread', detail: 'It leads', value: '40%' }, { title: 'Cake', detail: 'It is last', value: '' }],
  });
  const prompt = promptFor(job, '3 columns', earlier);
  assert.match(prompt, /An earlier report answered "What sells best\?"/);
  assert.match(prompt, /Bread leads\nBread sells best\.\n\n- Bread: It leads \(40%\)\n- Cake: It is last$/);
});

test('a long output loses its middle', () => {
  assert.equal(shorten('short\n'), 'short');
  const output = shorten(`start${'.'.repeat(20_000)}end`);
  assert.ok(output.length < 12_100);
  assert.match(output, /^start\.+\n\n\[8008 characters left out\. Print less\.\]\n\n\.+end$/);
});
