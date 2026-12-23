/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyze, readEvents } from './run';

const stream = (...parts: string[]) => new Response(parts.join('')).body!;
const line = (event: object) => `data: ${JSON.stringify(event)}\n\n`;
const collect = async <T>(events: AsyncIterable<T>) => {
  const all: T[] = [];
  for await (const event of events) all.push(event);
  return all;
};

test('reads events in any size of piece, past the heartbeats', async () => {
  const text = new TextEncoder().encode(`:\n\n${line({ type: 'text', text: 'Café ₹' })}data: [DONE]\n\n`);
  const pieces = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const byte of text) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
  assert.deepEqual(await collect(readEvents(pieces)), [{ type: 'text', text: 'Café ₹' }]);
});

test('a line that was cut off is an error', async () => {
  await assert.rejects(collect(readEvents(stream('data: {"type":"report_da'))), /connection was lost/);
});

/** Answers the next requests of the page with these. */
function answer(t: import('node:test').TestContext, ...responses: (() => Response)[]) {
  return t.mock.method(globalThis, 'fetch', async () => responses.shift()!());
}
const events = (...list: object[]) => () => new Response(list.map(line).join(''), { headers: { 'content-type': 'text/event-stream' } });
const run = () => collect(analyze({ generationId: 'g', question: 'Why?', datasetName: 'd' }, new AbortController().signal));

test('gives the events, and needs a report at the end', async (t) => {
  answer(t, events({ type: 'info', message: 'Hi' }, { type: 'report_data', data: {} }), events({ type: 'info', message: 'Hi' }));
  assert.equal((await run()).length, 2);
  await assert.rejects(run(), /connection was lost/);
});

test('errors are passed on in words', async (t) => {
  answer(
    t,
    events({ type: 'error', message: 'The key is wrong.' }),
    () => Response.json({ error: 'The limit for today is reached.' }, { status: 429 }),
    () => new Response('<h1>Bad gateway</h1>', { status: 502 }),
    () => new Response('<h1>Hello</h1>'),
    () => {
      throw new TypeError('Failed to fetch');
    },
  );
  await assert.rejects(run(), /^Error: The key is wrong\.$/);
  await assert.rejects(run(), /^Error: The limit for today is reached\.$/);
  await assert.rejects(run(), /answered with an error \(502\)/);
  await assert.rejects(run(), /cannot read/);
  await assert.rejects(run(), /could not be reached/);
});

test('a redirect is tried again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const redirect = () => new Response(null, { status: 302 });
  const fetch = answer(t, redirect, redirect, events({ type: 'report_data', data: {} }));
  const result = run();
  for (let i = 0; i < 2; i++) {
    await new Promise((resolve) => setImmediate(resolve));
    t.mock.timers.tick(2000);
  }
  assert.equal((await result).length, 1);
  assert.equal(fetch.mock.callCount(), 3);
});
