/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { type TestContext, test } from 'node:test';
import { chooseAi } from './choose';
import { type Conversation, startConversation } from './conversation';

/** One answer of a pretend service: a stream of events, half a stream, or an error. */
type Answer = { events: object[]; breaksOff?: boolean } | { status: number; body: object };

/** Starts a pretend service that gives these answers in turn and remembers what it was asked. */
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
  return { requests, url: `http://localhost:${(server.address() as AddressInfo).port}` };
}

interface Said {
  text: string;
  /** The arguments of a call to the tool, as the service sends them. */
  call?: string;
}

/** The same answer, the way each service would write it. */
const SERVICES: Record<string, { env: (url: string) => NodeJS.ProcessEnv; write: (said: Said) => object[] }> = {
  Claude: {
    env: (url) => ({ ANTHROPIC_API_KEY: 'k', AI_BASE_URL: url }),
    write({ text, call }) {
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
        { type: 'message_delta', delta: { stop_reason: call === undefined ? 'end_turn' : 'tool_use', stop_sequence: null }, usage: { output_tokens: 1 } },
        { type: 'message_stop' },
      ];
    },
  },
  OpenAI: {
    env: (url) => ({ OPENAI_API_KEY: 'k', AI_BASE_URL: url }),
    write({ text, call }) {
      const output = [
        { type: 'reasoning', id: 'r', summary: [], encrypted_content: 'kept' },
        { type: 'message', id: 't', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text, annotations: [] }] },
        ...(call === undefined ? [] : [{ type: 'function_call', id: 'f', call_id: 'call-1', name: 'python', arguments: call, status: 'completed' }]),
      ];
      return [
        { type: 'response.output_text.delta', delta: text, item_id: 't', output_index: 1, content_index: 0 },
        { type: 'response.completed', response: { id: 'x', status: 'completed', output } },
      ];
    },
  },
  'A compatible service': {
    env: (url) => ({ AI_BASE_URL: url, AI_MODEL: 'some-model' }),
    write({ text, call }) {
      const chunk = (delta: object, finish_reason: string | null = null) => ({ id: 'c', object: 'chat.completion.chunk', choices: [{ index: 0, delta, finish_reason }] });
      const part = (index: number, rest: object) => ({ index, ...rest });
      return [
        chunk({ role: 'assistant', content: text }),
        ...(call === undefined
          ? []
          : [
              chunk({ tool_calls: [part(0, { id: 'call-1', type: 'function', function: { name: 'python', arguments: call.slice(0, 5) }, extra_content: 'kept' })] }),
              chunk({ tool_calls: [part(0, { function: { arguments: call.slice(5) } })] }),
            ]),
        chunk({}, call === undefined ? 'stop' : 'tool_calls'),
      ];
    },
  },
};

const tool = { name: 'python', description: 'Runs Python.', input: 'code' };

function talkTo(env: NodeJS.ProcessEnv): { conversation: Conversation; heard: () => string } {
  let heard = '';
  const conversation = startConversation({ ai: chooseAi(env), instructions: 'Be brief.', tool, onText: (text) => (heard += text) });
  return { conversation, heard: () => heard };
}

for (const [name, { env, write }] of Object.entries(SERVICES)) {
  test(`${name}: calls the tool, and gets the output with everything that was said`, async (t) => {
    const { requests, url } = await pretend(t, [{ events: write({ text: 'Looking.', call: '{"code":"print(6 * 7)"}' }) }, { events: write({ text: 'It is 42.' }) }]);
    const { conversation, heard } = talkTo(env(url));
    assert.deepEqual(await conversation.send('What is 6 times 7?'), { text: 'Looking.', calls: [{ id: 'call-1', input: 'print(6 * 7)' }] });
    assert.deepEqual(await conversation.send([{ id: 'call-1', output: '42' }]), { text: 'It is 42.', calls: [] });
    assert.equal(heard(), 'Looking.It is 42.');

    const [first, second] = requests.map((request) => request.messages ?? request.input);
    assert.deepEqual(second.slice(0, first.length), first, 'the start of the conversation never changes');
    const added = JSON.stringify(second.slice(first.length));
    for (const part of ['Looking.', 'print(6 * 7)', 'call-1', 'kept', '42']) assert.ok(added.includes(part), `${part} is missing`);
  });

  test(`${name}: a call that cannot be read goes back to the AI`, async (t) => {
    const { url } = await pretend(t, [{ events: write({ text: 'Looking.', call: '{"cod":"print(1)"}' }) }]);
    const { calls } = await talkTo(env(url)).conversation.send('Hi');
    assert.equal(calls.length, 1);
    assert.ok(calls[0].problem);
  });

  test(`${name}: asks again when an answer breaks off, but not for ever`, async (t) => {
    const half = { events: write({ text: 'Half an' }).slice(0, name === 'Claude' ? 7 : 1), breaksOff: true };
    t.mock.method(console, 'warn', () => {});
    const { requests, url } = await pretend(t, [half, { events: write({ text: 'Whole.' }) }, half, half, half]);
    const { conversation } = talkTo(env(url));
    assert.equal((await conversation.send('Hi')).text, 'Whole.');
    assert.deepEqual(requests[0], requests[1]);
    await assert.rejects(conversation.send('And now?'), /broke off\. Try again\./);
    assert.equal(requests.length, 5);
  });

  test(`${name}: says what to do when the key or the model is wrong`, async (t) => {
    const refusal = (status: number) => ({ status, body: { error: { message: 'secret detail' } } });
    const { url } = await pretend(t, [refusal(401), refusal(404), { status: 400, body: { error: { message: 'The prompt is too long.' } } }]);
    const { conversation } = talkTo(env(url));
    await assert.rejects(conversation.send('Hi'), /did not accept this server's key\. If the server is yours, check \w+_API_KEY\.$/);
    await assert.rejects(conversation.send('Hi'), /does not know the model ".+"\. If the server is yours, check AI_MODEL\.$/);
    await assert.rejects(conversation.send('Hi'), /could not do this: The prompt is too long\.$/);
  });
}

test('a model that cannot call tools writes its code in the answer', async (t) => {
  const { env, write } = SERVICES['A compatible service'];
  const { requests, url } = await pretend(t, [
    { status: 400, body: { error: { message: 'some-model does not support tools' } } },
    { events: write({ text: 'Looking.\n```python\nprint(1)\n```' }) },
    { events: write({ text: 'It is 1.' }) },
  ]);
  const { conversation } = talkTo(env(url));
  assert.deepEqual((await conversation.send('Hi')).calls, [{ id: 'block', input: 'print(1)' }]);
  assert.equal((await conversation.send([{ id: 'block', output: '1' }])).text, 'It is 1.');
  assert.deepEqual(requests.map((request) => Boolean(request.tools)), [true, false, false]);
});

test('nothing stays at OpenAI', async (t) => {
  const { env, write } = SERVICES.OpenAI;
  const { requests, url } = await pretend(t, [{ events: write({ text: 'Hello.' }) }]);
  await talkTo(env(url)).conversation.send('Hi');
  assert.equal(requests[0].store, false);
});
