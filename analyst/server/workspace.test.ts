/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addPictures, fallbackReport, readWorkspace, reportInText } from './workspace';

const files = (entries: Record<string, string>) =>
  new Map(Object.entries(entries).map(([name, content]) => [name, Buffer.from(content)]));
const said = { question: 'Why?', datasetName: 'sales', text: '' };

test('finds the report, the pictures and the result tables', () => {
  const workspace = readWorkspace(
    files({
      './workspace/data/report.json': '{"title":"T","charts":[{"title":"A","file":"charts/a.png"}]}',
      './workspace/charts/a.png': 'png',
      './workspace/charts/extra_one.png': 'png',
      './workspace/data/sales.csv': 'raw\n1',
      './workspace/data/analysis/by_branch.csv': 'branch,total\nHarbour,3',
    }),
  );
  assert.equal(workspace.report?.title, 'T');
  assert.deepEqual([...workspace.results.keys()], ['by_branch.csv']);
  const { charts } = addPictures(workspace.report!, new Map([['a.png', '/1'], ['extra_one.png', '/2']]));
  assert.deepEqual(charts.map(({ title, image }) => [title, image]), [['A', '/1'], ['Extra one', '/2']]);
});

test('a chart without a picture keeps its place but claims no address', () => {
  const report = readWorkspace(files({ 'report.json': '{"title":"T","charts":[{"file":"charts/a.png","image":"http://elsewhere/x.png"}]}' })).report!;
  assert.equal(addPictures(report, new Map()).charts[0].image, undefined);
});

test('without a report, the tables are shown as they are', () => {
  const rows = Array.from({ length: 30 }, (_, i) => `"Item ${i}, big",${i},`).join('\n');
  const workspace = readWorkspace(files({ 'data/analysis/top_items.csv': `item,sold,note\n${rows}`, 'data/report.json': '{oops' }));
  const report = fallbackReport(workspace, said)!;
  assert.equal(report.tables[0].title, 'Top items');
  assert.equal(report.tables[0].rows.length, 20);
  assert.deepEqual(report.tables[0].rows[1], ['Item 1, big', 1, null]);
  assert.match(report.executive_summary, /did not write a summary/);
});

test('the words of the agent are used when there are any, without their code', () => {
  const report = fallbackReport(readWorkspace(new Map()), { ...said, text: 'Sales rose.\n```json\n{}\n```' })!;
  assert.equal(report.executive_summary, 'Sales rose.');
  const long = fallbackReport(readWorkspace(new Map()), { ...said, text: 'word '.repeat(200) })!;
  assert.ok(long.executive_summary.length <= 501 && long.executive_summary.endsWith('word…'));
  assert.equal(fallbackReport(readWorkspace(new Map()), said), null);
});

test('a report written out in the answer is found, skipping other blocks', () => {
  const block = (json: string) => `\n\`\`\`json\n${json}\n\`\`\`\n`;
  const text = `First${block('{"title":"Old"}')}then${block('{"title":"New"}')}and${block('{broken')}${block('{"rows":3}')}`;
  assert.equal(reportInText(text)?.title, 'New');
  assert.equal(reportInText('No report here.'), null);
});

test("the visitor's own files are never shown as results", () => {
  const left = files({ 'data/sales.csv': 'a\n1', 'totals.csv': 'b\n2' });
  assert.deepEqual([...readWorkspace(left, ['sales.csv']).results.keys()], ['totals.csv']);
  assert.equal(fallbackReport(readWorkspace(files({ 'data/sales.csv': 'a\n1' }), ['sales.csv']), said), null);
});
