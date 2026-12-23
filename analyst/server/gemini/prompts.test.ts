/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstPrompt, followUpPrompt } from './prompts';

test('a question cannot break out of the command that builds the report', () => {
  const question = 'Why?"; rm -rf / #\n`whoami` $(id) \\';
  for (const prompt of [
    firstPrompt({ question, datasetName: 'a"b', fileNames: ['a.csv'], cloudFiles: 0 }),
    followUpPrompt({ question, datasetName: 'a"b' }),
  ]) {
    const commands = prompt.match(/build_report\.py --workspace .*/g)!;
    assert.ok(commands.length);
    for (const command of commands) {
      assert.match(command, /^build_report\.py --workspace \.\/workspace --question "[^"`$\\]*" --dataset-name "a b"/);
    }
  }
});

test('the download step only appears when files are in Cloud Storage', () => {
  const ask = { question: 'Why?', datasetName: 'sales', fileNames: ['a.csv', 'b.csv'] };
  assert.doesNotMatch(firstPrompt({ ...ask, cloudFiles: 0 }), /download_gcs/);
  assert.match(firstPrompt({ ...ask, cloudFiles: 1 }), /python \/\.agents\/download_gcs\.py/);
  assert.match(firstPrompt({ ...ask, cloudFiles: 0 }), /2 CSV file\(s\)\. The files .*: a\.csv, b\.csv\./);
});
