/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type AgentEvent, environmentIdOf, interactionIdOf, parseEvent, readInteraction, textOf } from './api';

const delta = (value: object) => parseEvent({ event_type: 'step.delta', delta: value });

/** A response whose body arrives in the given pieces. */
function streamOf(...chunks: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    }),
  );
}

async function collect(response: Response): Promise<AgentEvent[]> {
  const events: AgentEvent[] = [];
  for await (const event of readInteraction(response)) events.push(event);
  return events;
}

test('a tool call is found whichever way the API writes it', () => {
  const args = { code: 'print(1)' };
  const call = { type: 'tool_call', name: 'code_execution_call', arguments: args };
  assert.deepEqual(delta({ type: 'code_execution_call', arguments: args }), call);
  assert.deepEqual(delta({ type: 'code_execution_call', arguments: JSON.stringify(args) }), call);
  assert.deepEqual(delta({ call: { name: 'code_execution_call', arguments: args } }), call);
  assert.deepEqual(delta({ name: 'search' }), { type: 'tool_call', name: 'search', arguments: {} });
});

test('a tool result is text, even when it arrives as an object', () => {
  assert.deepEqual(delta({ name: 'run', result: 'done' }), { type: 'tool_result', name: 'run', result: 'done' });
  assert.deepEqual(delta({ name: 'run', response: { ok: true } }), { type: 'tool_result', name: 'run', result: '{"ok":true}' });
  assert.equal(delta({ result: '' })?.type, 'tool_result');
});

test('thoughts and answers are told apart', () => {
  assert.deepEqual(delta({ type: 'text', text: 'Hello' }), { type: 'text', text: 'Hello' });
  assert.equal(delta({ type: 'thought_summary', text: 'Hmm' })?.type, 'thinking');
  assert.equal(delta({ thought: 'Hmm' })?.type, 'thinking');
  assert.equal(delta({ type: 'thinking', summary: 'Hmm' })?.type, 'thinking');
  assert.deepEqual(delta({ content: { type: 'text', text: 'Hi' } }), { type: 'text', text: 'Hi' });
  assert.deepEqual(delta({ content: [{ type: 'text', text: 'a' }, 'b'] }), { type: 'text', text: 'ab' });
  assert.equal(delta({ content: [{ type: 'thought', text: 'a' }] })?.type, 'thinking');
});

test('events with nothing to show are skipped', () => {
  assert.equal(delta({ type: 'thought_signature', signature: 'abc' }), null);
  assert.equal(delta({ type: 'text', text: '' }), null);
  assert.equal(parseEvent({ event_type: 'step.start' }), null);
  assert.equal(parseEvent({ event_type: 'step.delta' }), null);
});

test('the stream can be cut anywhere, even inside a character or before the last line break', async () => {
  const line = `data: ${JSON.stringify({ event_type: 'step.delta', delta: { type: 'text', text: '₹5' } })}`;
  const bytes = new TextEncoder().encode(`event: x\n${line}\n\nnot data\ndata: {broken\n${line}`);
  const pieces = Array.from({ length: Math.ceil(bytes.length / 7) }, (_, i) => bytes.slice(i * 7, i * 7 + 7));
  const response = new Response(
    new ReadableStream({
      start(controller) {
        for (const piece of pieces) controller.enqueue(piece);
        controller.close();
      },
    }),
  );
  assert.deepEqual(await collect(response), [
    { type: 'text', text: '₹5' },
    { type: 'text', text: '₹5' },
  ]);
});

test('nothing is read after the end marker', async () => {
  const events = await collect(streamOf('data: [DONE]\n', 'data: {"event_type":"interaction.completed"}\n'));
  assert.deepEqual(events, [{ type: 'done' }]);
});

test('the sandbox and interaction ids are found in every known place', () => {
  assert.equal(environmentIdOf({ environment: { env_id: 'abc' } }), 'abc');
  assert.equal(environmentIdOf({ environment: { name: 'environments/abc' } }), 'abc');
  assert.equal(environmentIdOf({ environment_id: 'environment-abc' }), 'abc');
  assert.equal(environmentIdOf({ environment: { id: ' ' } }), undefined);
  assert.equal(environmentIdOf(undefined), undefined);
  assert.equal(interactionIdOf({ id: ' i1 ' }), 'i1');
  assert.equal(interactionIdOf({}), undefined);
});

test('the text of a finished interaction leaves out the thinking', () => {
  const steps = [
    { type: 'thought', content: [{ type: 'text', text: 'secret' }] },
    { type: 'message', content: [{ type: 'text', text: 'One. ' }, 'Two.', { type: 'thought', text: 'no' }] },
    { type: 'code' },
  ];
  assert.equal(textOf({ steps }), 'One. Two.');
  assert.equal(textOf({}), '');
});
