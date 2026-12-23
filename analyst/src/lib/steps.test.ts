/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readCall, stageOf, subjectOf } from './steps';

test('says what a command or a piece of Python does', () => {
  const stages = {
    'python3 /.agents/skills/visualization/scripts/make_chart.py --title "A"': 'Drawing charts',
    'python3 build_report.py': 'Writing the report',
    'save_report("A", "B", [], [])': 'Writing the report',
    'python3 /.agents/download_gcs.py': 'Loading the data',
    'python3 profile_data.py > data/profile.json': 'Getting to know the data',
    'from sklearn.cluster import KMeans': 'Building a model',
    "df.groupby('branch').sum()": 'Working out the numbers',
    'pip install polars': 'Setting up',
  };
  for (const [code, stage] of Object.entries(stages)) assert.equal(stageOf(code), stage, code);
  assert.equal(stageOf('ls -la'), null);
});

test('finds the code and the file, whatever they are called', () => {
  assert.deepEqual(readCall({ command: 'ls' }), { code: 'ls', file: '' });
  assert.deepEqual(readCall({ arguments: { code: 'print(1)', TargetFile: 'a.py' } }), { code: 'print(1)', file: 'a.py' });
  assert.deepEqual(readCall({ path: 'a.py' }), { code: '', file: 'a.py' });
  assert.deepEqual(readCall({ query: 'x' }), { code: '{\n  "query": "x"\n}', file: '' });
  assert.deepEqual(readCall(null), { code: '', file: '' });
});

test('names the charts, or uses the first comment', () => {
  assert.equal(subjectOf('make_chart(t, "bar", title="By branch")\nmake_chart(t, "line", title=\'By "week"\')'), 'By branch, By "week"');
  assert.equal(subjectOf("make_chart.py --x a --title 'By branch' --y b"), 'By branch');
  assert.equal(subjectOf('import pandas\n# Total by branch\ndf.sum()'), 'Total by branch');
  assert.equal(subjectOf('df.sum()'), '');
});
