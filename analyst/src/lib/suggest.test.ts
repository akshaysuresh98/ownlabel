/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readReport } from '../../lib/report';
import { firstQuestions, followUps, isLabel, mentionedColumns } from './suggest';

test('first questions use the names in the file', () => {
  const columns = [
    { name: 'date', type: 'date' as const },
    { name: 'order_id', type: 'number' as const },
    { name: 'customer', type: 'text' as const, distinct: 700 },
    { name: 'branch', type: 'text' as const, distinct: 3 },
    { name: 'revenue', type: 'number' as const },
    { name: 'waste', type: 'number' as const },
  ];
  assert.deepEqual(firstQuestions(columns), [
    'How has revenue changed over time?',
    'Which branch has the highest revenue, and why?',
    'Is there a link between revenue and waste?',
  ]);
  assert.deepEqual(firstQuestions([{ name: 'notes', type: 'text' }]), []);
});

test('follow-ups fit the topic, then the columns, then anything', () => {
  const report = readReport({ title: 'T', question: 'Which values are unusual?' })!;
  assert.deepEqual(followUps(report, 'bakery-sales', []), ["What will next month's sales be?", 'What drives sales the most?']);
  assert.match(followUps(report, 'my rides 2026', [])[0], /at my best/);
  const height = readReport({ title: 'T', tables: [{ title: 'A', columns: ['tree', 'height'], rows: [['Oak', 20]] }] })!;
  assert.equal(followUps(height, 'trees', [])[0], 'Which tree has the highest height, and why?');
  assert.equal(followUps(report, 'trees', []).length, 3);
});

test('years, codes and numbers of things are not amounts', () => {
  for (const name of ['id', 'order_id', 'Order ID', 'orderId', 'year', 'zip']) assert.ok(isLabel(name), name);
  for (const name of ['paid', 'yearly_total', 'revenue', 'grid']) assert.ok(!isLabel(name), name);
});

test('finds the columns that a question talks about', () => {
  const columns = ['unit_price', 'Branch', 'orderDate', 'age', 'Umsatz €', ''];
  assert.deepEqual([...mentionedColumns('Do Unit Prices differ by branch?', columns)], ['unit_price', 'Branch']);
  assert.deepEqual([...mentionedColumns('What is the average orderDate, and umsatz?', columns)], ['orderDate', 'Umsatz €']);
  assert.equal(mentionedColumns('', columns).size, 0);
});
