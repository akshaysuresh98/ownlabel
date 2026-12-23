/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The Responses API, which OpenAI and Grok share. */

import OpenAI from 'openai';
import type { Response, ResponseInputItem } from 'openai/resources/responses/responses';
import type { Call, Conversation, Options } from './conversation';
import { AiProblem, untilWhole } from './problems';

export function responses(options: Options): Conversation {
  const { ai, instructions, history = [], tool, effort = 'medium', signal, onText, onThinking } = options;
  const client = new OpenAI({ apiKey: ai.key, baseURL: ai.url });
  const canThink = /^(gpt-[5-9]|o\d|grok-4\.[3-9]|grok-[5-9])/.test(ai.model);
  const items: ResponseInputItem[] = history.map(({ role, text }) => ({ role, content: text }));

  async function ask(onStart: () => void): Promise<Response | null> {
    const stream = await client.responses.create(
      {
        model: ai.model,
        instructions,
        input: items,
        stream: true,
        // Nothing is kept at the service, so each request carries the whole conversation, the hidden reasoning included.
        store: false,
        ...(canThink && { reasoning: { effort }, include: ['reasoning.encrypted_content' as const] }),
        ...(tool && {
          tools: [
            {
              type: 'function' as const,
              name: tool.name,
              description: tool.description,
              strict: true,
              parameters: {
                type: 'object',
                properties: { [tool.input]: { type: 'string' } },
                required: [tool.input],
                additionalProperties: false,
              },
            },
          ],
        }),
      },
      { signal },
    );
    onStart();
    for await (const event of stream) {
      switch (event.type) {
        case 'response.output_text.delta':
          onText?.(event.delta);
          break;
        case 'response.reasoning_summary_text.delta':
          onThinking?.(event.delta);
          break;
        case 'response.completed':
        case 'response.incomplete':
        case 'response.failed':
          return event.response;
        case 'error':
          throw new AiProblem(`${ai.name} could not do this: ${event.message}`);
      }
    }
    return null;
  }

  return {
    async send(input) {
      if (typeof input === 'string') items.push({ role: 'user', content: input });
      else items.push(...input.map(({ id, output }) => ({ type: 'function_call_output' as const, call_id: id, output: output || '(no output)' })));

      const response = await untilWhole(options, ask);
      if (response.status === 'failed') {
        throw new AiProblem(`${ai.name} could not do this: ${response.error?.message ?? 'it gave no reason.'}`);
      }
      if (response.status === 'incomplete') {
        const reason = response.incomplete_details?.reason;
        throw new AiProblem(
          reason === 'content_filter'
            ? `${ai.name} declined to answer this. Ask it in another way.`
            : `${ai.name} stopped before the answer was finished. Ask something narrower.`,
        );
      }

      // Everything goes back with the next request.
      items.push(...(response.output as ResponseInputItem[]));
      const text = response.output
        .flatMap((item) => (item.type === 'message' ? item.content : []))
        .map((part) => (part.type === 'output_text' ? part.text : part.type === 'refusal' ? part.refusal : ''))
        .join('');
      const calls = response.output.flatMap((item) => (item.type === 'function_call' ? [readCall(item.call_id, item.arguments, tool?.input)] : []));
      return { text, calls };
    },
  };
}

/** Reads the arguments of a call, which arrive as a string of JSON. */
export function readCall(id: string, json: string, inputName = ''): Call {
  try {
    const input = JSON.parse(json)?.[inputName];
    if (typeof input === 'string') return { id, input };
  } catch {
    // Not valid JSON. The AI gets it back and can write it again.
  }
  return { id, input: '', problem: `The arguments could not be read. They must be JSON with a string named "${inputName}".` };
}
