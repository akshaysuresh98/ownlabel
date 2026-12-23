/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readReport } from './report';

test('the example report comes through complete', () => {
  const raw = JSON.parse(readFileSync('public/example/report.json', 'utf8'));
  const report = readReport(raw)!;
  assert.equal(report.title, raw.title);
  assert.equal(report.insights.length, raw.insights.length);
  assert.deepEqual(report.tables.map((table) => table.rows), raw.tables.map((table: { rows: unknown }) => table.rows));
  assert.ok(report.charts.length && report.charts.every((chart) => chart.data && chart.image));
});

test('missing and misshapen parts become empty ones', () => {
  const report = readReport({ title: 'T', insights: 'none', tables: [{ columns: ['a'], rows: [[1], 'x', [{ b: 2 }]] }, 4], recommendations: ['Do it', '', null] })!;
  assert.deepEqual(report.insights, []);
  assert.deepEqual(report.charts, []);
  assert.deepEqual(report.tables.map((table) => table.rows), [[[1], ['{"b":2}']]]);
  assert.deepEqual(report.recommendations, ['Do it']);
});

test('a chart whose columns do not exist falls back to its picture', () => {
  const data = { type: 'bar', x: 'a', y: ['b'], columns: ['a', 'c'], rows: [['x', 1]] };
  const [chart] = readReport({ charts: [{ title: 'C', file: 'charts/c.png', data }] })!.charts;
  assert.equal(chart.data, undefined);
  assert.equal(chart.file, 'charts/c.png');
});

test('something that is not a report is not shown as one', () => {
  for (const raw of [null, 'text', [], {}, { insights: [{}] }]) assert.equal(readReport(raw), null);
});
