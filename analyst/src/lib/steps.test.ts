/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stageOf, subjectOf } from './steps';

test('says what a piece of Python does', () => {
  const stages = {
    'make_chart(table, "bar", title="By branch")': 'Drawing charts',
    'save_report("A", "B", [], [])': 'Writing the report',
    'from sklearn.cluster import KMeans': 'Building a model',
    "df.groupby('branch').sum()": 'Working out the numbers',
  };
  for (const [code, stage] of Object.entries(stages)) assert.equal(stageOf(code), stage, code);
  assert.equal(stageOf('print(1 + 1)'), null);
});

test('names the charts, or uses the first comment', () => {
  assert.equal(subjectOf('make_chart(t, "bar", title="By branch")\nmake_chart(t, "line", title=\'By "week"\')'), 'By branch, By "week"');
  assert.equal(subjectOf('import pandas\n# Total by branch\ndf.sum()'), 'Total by branch');
  assert.equal(subjectOf('df.sum()'), '');
});
