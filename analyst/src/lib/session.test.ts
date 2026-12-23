/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readReport } from '../../lib/report';
import { type Session, applyEvent, cleanText, headlineOf, reduceSession, restore } from './session';

const begin = (): Session => reduceSession(null, { type: 'start', id: 'a', question: 'Why?', datasetName: 'sales', columns: [], now: 1000 })!;
const report = readReport({ title: 'Bread leads', question: 'Why?' })!;

test('a run goes from the first event to the report', () => {
  let session = begin();
  const send = (event: Parameters<typeof applyEvent>[1], now = 1000) => (session = reduceSession(session, { type: 'event', id: 'a', event, now })!);
  send({ type: 'session', environmentId: 'env-1' });
  send({ type: 'info', message: 'Setting up' }, 2400);
  send({ type: 'tool_call', name: 'python', arguments: { code: 'make_chart(df, "bar")' } }, 6000);
  send({ type: 'tool_result', name: 'python', result: 'Chart saved' }, 9000);
  send({ type: 'report_data', data: report }, 9500);
  session = reduceSession(session, { type: 'end', id: 'a', status: 'done', now: 10_000 })!;

  const [turn] = session.turns;
  assert.equal(session.environmentId, 'env-1');
  assert.deepEqual([turn.status, turn.took, turn.stage, turn.report], ['done', 9, 'Drawing charts', report]);
  assert.deepEqual(turn.steps, [
    { kind: 'note', at: 1, text: 'Setting up' },
    { kind: 'tool', at: 5, text: 'make_chart(df, "bar")', file: '', output: 'Chart saved' },
  ]);
});

test('text grows, whether the service sends the next words or everything so far', () => {
  const texts = (...parts: string[]) => parts.reduce((turn, text) => applyEvent(turn, { type: 'text', text }, 0), begin().turns[0]).steps.map((step) => step.text);
  assert.deepEqual(texts('Sales', ' rose'), ['Sales rose']);
  assert.deepEqual(texts('Sales', 'Sales rose'), ['Sales rose']);
  assert.deepEqual(texts('Sales', 'Sales'), ['Sales']);
});

test('each output goes to the call that is waiting for it', () => {
  let turn = begin().turns[0];
  for (const code of ['one', 'two']) turn = applyEvent(turn, { type: 'tool_call', name: 'run', arguments: { command: code, path: 'a.py' } }, 0);
  for (const result of ['1', 'x'.repeat(4000), '3']) turn = applyEvent(turn, { type: 'tool_result', name: 'run', result }, 0);
  assert.deepEqual(turn.steps.map(({ text, file }) => [text, file]), [['one', 'a.py'], ['two', 'a.py'], ['', undefined]]);
  assert.deepEqual(turn.steps.map(({ output }) => output!.length), [1, 3001, 1]);
});

test('a follow-up is added, and an earlier report can be shown again', () => {
  let session = reduceSession(begin(), { type: 'follow-up', id: 'b', question: 'And now?', now: 5000 })!;
  assert.deepEqual([session.turns.length, session.shownId], [2, 'b']);
  session = reduceSession(session, { type: 'show', id: 'a' })!;
  assert.equal(session.shownId, 'a');
  assert.equal(reduceSession(session, { type: 'close' }), null);
});

test('after a reload, a question that was running has stopped', () => {
  const [turn] = restore(begin())!.turns;
  assert.equal(turn.status, 'stopped');
  assert.match(turn.error!, /reloaded/);
  assert.equal(restore(null), null);
  assert.equal(restore({} as Session), null);
});

test('calls that were written into the answer are left out', () => {
  assert.equal(cleanText('Done.\n\n\n\ncall:default_api:bash{"command": "ls"}'), 'Done.');
});

test('the headline is the finding, or else the question', () => {
  assert.equal(headlineOf(report, 'Why?'), 'Bread leads');
  assert.equal(headlineOf({ ...report, title: 'Analysis: sales' }, 'Why?'), 'Why?');
  assert.equal(headlineOf({ ...report, title: '' }, ''), 'Why?');
});
