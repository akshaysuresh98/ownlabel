/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The Chat Completions API, which most other services and programs for local models understand. */

import { randomUUID } from 'node:crypto';
import OpenAI from 'openai';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import type { Conversation, Options } from './conversation';
import { AiProblem, untilWhole } from './problems';
import { readCall } from './responses';

/** This model cannot call tools. */
export class NoToolsError extends AiProblem {}

interface PartialCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export function compatible(options: Options): Conversation {
  const { ai, instructions, history = [], tool, signal, onText, onThinking } = options;
  // The library insists on a key, and a model on your own computer has none.
  const client = new OpenAI({ apiKey: ai.key || 'none', baseURL: ai.url });
  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: instructions },
    ...history.map(({ role, text }) => ({ role, content: text })),
  ];

  async function ask(onStart: () => void) {
    let text = '';
    let thinking = '';
    let reason: string | null = null;
    const calls: PartialCall[] = [];
    const request = client.chat.completions.create(
      {
        model: ai.model,
        messages,
        stream: true,
        ...(tool && {
          tools: [
            {
              type: 'function' as const,
              function: {
                name: tool.name,
                description: tool.description,
                parameters: { type: 'object', properties: { [tool.input]: { type: 'string' } }, required: [tool.input] },
              },
            },
          ],
        }),
      },
      { signal },
    );
    const stream = await request.catch((error) => {
      // There is no agreed error for this, so the words are all there is to go by.
      if (tool && [400, 404, 422, 500, 501].includes(error.status) && /tool|function/i.test(error.message)) throw new NoToolsError(error.message);
      throw error;
    });
    onStart();
    for await (const chunk of stream) {
      const choice = chunk.choices?.[0];
      if (!choice) continue;
      reason = choice.finish_reason ?? reason;
      const delta = choice.delta as typeof choice.delta & { reasoning_content?: string; reasoning?: string };
      if (delta?.content) {
        text += delta.content;
        onText?.(delta.content);
      }
      const thought = delta?.reasoning_content ?? delta?.reasoning;
      if (typeof thought === 'string' && thought) {
        onThinking?.(thought);
        if (delta.reasoning_content) thinking += thought;
      }
      for (const { index, id, function: part, ...rest } of delta?.tool_calls ?? []) {
        // Some services leave the number out and send each call in one piece.
        const call = (calls[index ?? calls.length] ??= { id: '', type: 'function', function: { name: '', arguments: '' } });
        // Some add fields of their own, which they want to see again.
        Object.assign(call, rest);
        call.id ||= id || `call_${randomUUID()}`;
        call.function.name ||= part?.name ?? '';
        call.function.arguments += part?.arguments ?? '';
      }
    }
    if (!reason && !text && !calls.length) return null;
    return { text, thinking, reason, calls: calls.filter(Boolean) };
  }

  return {
    async send(input) {
      if (typeof input === 'string') messages.push({ role: 'user', content: input });
      else messages.push(...input.map(({ id, output }) => ({ role: 'tool' as const, tool_call_id: id, content: output || '(no output)' })));

      const { text, thinking, reason, calls } = await untilWhole(options, ask);
      if (reason === 'length') throw new AiProblem(`${ai.name} stopped before the answer was finished. Ask something narrower.`);
      if (reason === 'content_filter') throw new AiProblem(`${ai.name} declined to answer this. Ask it in another way.`);

      messages.push({
        role: 'assistant',
        content: text || null,
        ...(calls.length && { tool_calls: calls }),
        // Services that send their reasoning in this field also want it back.
        ...(thinking && calls.length && { reasoning_content: thinking }),
      } as ChatCompletionMessageParam);
      return { text, calls: calls.map((call) => readCall(call.id, call.function.arguments, tool?.input)) };
    },
  };
}
