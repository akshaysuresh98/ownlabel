/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { type TestContext, test } from 'node:test';
import { chooseAi } from './choose';
import { type Conversation, type Options, startConversation } from './conversation';
import { Declined, explain } from './problems';

/** One answer of the pretend API: a stream of events, half a stream, or an error. */
type Answer = { events: object[]; breaksOff?: boolean } | { status: number; body: object };

/** Starts a pretend API that gives these answers in turn and remembers what it was asked. */
async function pretend(t: TestContext, answers: Answer[]) {
  const requests: any[] = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const part of req) body += part;
    requests.push(JSON.parse(body));
    const answer = answers.shift()!;
    if ('status' in answer) {
      res.writeHead(answer.status, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer.body));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    for (const event of answer.events) {
      res.write(`${'type' in event ? `event: ${event.type}\n` : ''}data: ${JSON.stringify(event)}\n\n`);
    }
    if (answer.breaksOff) setTimeout(() => res.destroy(), 50);
    else res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  t.after(() => server.close());
  process.env.ANTHROPIC_API_KEY = 'k';
  process.env.ANTHROPIC_BASE_URL = `http://localhost:${(server.address() as AddressInfo).port}`;
  return requests;
}

interface Said {
  text: string;
  /** The input of a call to the tool, as the API sends it. */
  call?: string;
  stop?: string;
}

/** An answer the way Claude's API writes it. */
function write({ text, call, stop = call === undefined ? 'end_turn' : 'tool_use' }: Said): object[] {
  const message = { id: 'm', type: 'message', role: 'assistant', model: 'm', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } };
  const block = (index: number, content_block: object, ...deltas: object[]) => [
    { type: 'content_block_start', index, content_block },
    ...deltas.map((delta) => ({ type: 'content_block_delta', index, delta })),
    { type: 'content_block_stop', index },
  ];
  return [
    { type: 'message_start', message },
    ...block(0, { type: 'thinking', thinking: '', signature: '' }, { type: 'thinking_delta', thinking: 'Hm.' }, { type: 'signature_delta', signature: 'kept' }),
    ...block(1, { type: 'text', text: '' }, { type: 'text_delta', text }),
    ...(call === undefined ? [] : block(2, { type: 'tool_use', id: 'call-1', name: 'python', input: {} }, { type: 'input_json_delta', partial_json: call })),
    { type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 1 } },
    { type: 'message_stop' },
  ];
}

const tool = { name: 'python', description: 'Runs Python.', input: 'code' };

function talk(model = '', options: Partial<Options> = {}): { conversation: Conversation; heard: () => string } {
  let heard = '';
  const ai = chooseAi({ ANTHROPIC_API_KEY: 'k', AI_MODEL: model });
  const conversation = startConversation({ ai, instructions: 'Be brief.', tool, onText: (text) => (heard += text), ...options });
  return { conversation, heard: () => heard };
}

test('calls the tool, and gets the output with everything that was said', async (t) => {
  const requests = await pretend(t, [{ events: write({ text: 'Looking.', call: '{"code":"print(6 * 7)"}' }) }, { events: write({ text: 'It is 42.' }) }]);
  const { conversation, heard } = talk();
  assert.deepEqual(await conversation.send('What is 6 times 7?'), { text: 'Looking.', calls: [{ id: 'call-1', input: 'print(6 * 7)' }] });
  assert.deepEqual(await conversation.send([{ id: 'call-1', output: '42' }]), { text: 'It is 42.', calls: [] });
  assert.equal(heard(), 'Looking.It is 42.');

  const [first, second] = requests.map(({ messages }) => messages);
  assert.deepEqual(second.slice(0, first.length), first, 'the start of the conversation never changes');
  const added = JSON.stringify(second.slice(first.length));
  for (const part of ['Looking.', 'print(6 * 7)', 'call-1', 'kept', '42']) assert.ok(added.includes(part), `${part} is missing`);
});

test('each model only gets the settings that it knows', async (t) => {
  const settings = {
    'claude-opus-5-6': 'adaptive',
    'claude-haiku-5-5': 'adaptive',
    'claude-haiku-4-5': undefined,
  };
  const requests = await pretend(t, Object.keys(settings).map(() => ({ events: write({ text: 'Hello.' }) })));
  for (const model of Object.keys(settings)) await talk(model).conversation.send('Hi');
  assert.deepEqual(Object.fromEntries(requests.map(({ model, thinking }) => [model, thinking?.type])), settings);
});

test('when Claude declines, it says so and no other model is asked', async (t) => {
  const requests = await pretend(t, [{ events: write({ text: '', stop: 'refusal' }) }]);
  await assert.rejects(talk().conversation.send('Hi'), (error) => error instanceof Declined && /^Claude declined to answer this\./.test(error.message));
  assert.equal(requests.length, 1);
  assert.equal(requests[0].fallbacks, undefined);
});

test('an answer can be kept short', async (t) => {
  const requests = await pretend(t, [{ events: write({ text: 'Hello.' }) }, { events: write({ text: 'Hel', stop: 'max_tokens' }) }]);
  await talk().conversation.send('Hi');
  await assert.rejects(talk('', { maxTokens: 500 }).conversation.send('Hi'), /stopped before the answer was finished/);
  assert.deepEqual(requests.map(({ max_tokens }) => max_tokens), [64_000, 500]);
});

test('a call that cannot be read goes back to Claude', async (t) => {
  await pretend(t, [{ events: write({ text: 'Looking.', call: '{"cod":"print(1)"}' }) }]);
  const { calls } = await talk().conversation.send('Hi');
  assert.equal(calls.length, 1);
  assert.ok(calls[0].problem);
});

test('asks again when an answer breaks off, but not for ever', async (t) => {
  const half = { events: write({ text: 'Half an' }).slice(0, 7), breaksOff: true };
  t.mock.method(console, 'warn', () => {});
  const requests = await pretend(t, [half, { events: write({ text: 'Whole.' }) }, half, half, half]);
  const { conversation } = talk();
  assert.equal((await conversation.send('Hi')).text, 'Whole.');
  assert.deepEqual(requests[0], requests[1]);
  await assert.rejects(conversation.send('And now?'), /broke off\. Try again\./);
  assert.equal(requests.length, 5);
});

test('says what to do when the key or the model is wrong', async (t) => {
  const refusal = (status: number, message = 'secret detail') => ({ status, body: { error: { message } } });
  await pretend(t, [refusal(401), refusal(404), refusal(400, 'The prompt is too long.')]);
  const { conversation } = talk();
  await assert.rejects(conversation.send('Hi'), /did not accept this server's key\. If the server is yours, check ANTHROPIC_API_KEY\.$/);
  await assert.rejects(conversation.send('Hi'), /does not know the model "claude-opus-5-6"\. If the server is yours, check AI_MODEL\.$/);
  await assert.rejects(conversation.send('Hi'), /could not do this: The prompt is too long\.$/);
});

test('says when to try again', () => {
  const say = (status: number) => explain(Object.assign(new Error('secret detail'), { status }), 'm').message;
  for (const status of [402, 429]) assert.match(say(status), /has reached a limit\. Try again later\./);
  for (const status of [500, 503, 529]) assert.match(say(status), new RegExp(`has a problem at the moment \\(${status}\\)\\. Try again in a minute\\.$`));
});
