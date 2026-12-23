/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Anthropic from '@anthropic-ai/sdk';
import type { Call, Conversation, Options, Result } from './conversation';
import { AiProblem, explain, untilWhole } from './problems';

type Message = Anthropic.Beta.BetaMessage;
type MessageParam = Anthropic.Beta.BetaMessageParam;

export function claude(options: Options): Conversation {
  const { ai, instructions, history = [], tool, effort = 'medium', signal, onText, onThinking } = options;
  // Without a key, the SDK looks for a sign-in made with `ant auth login`.
  const client = new Anthropic({ apiKey: ai.key || undefined, baseURL: ai.url });
  // Another address can be a gateway that only knows the basics of the API.
  const isAnthropic = !ai.url;
  const isOlderModel = /-4-[0-5]\b/.test(ai.model);
  /** If a safety check declines a request by mistake, another Claude model answers it. */
  const canFallBack = isAnthropic && /^claude-(fable|mythos|opus|sonnet)-5/.test(ai.model);

  const request: Omit<Anthropic.Beta.MessageCreateParamsNonStreaming, 'messages'> = {
    model: ai.model,
    max_tokens: 64_000,
    system: instructions,
    ...(tool && {
      tools: [
        {
          name: tool.name,
          description: tool.description,
          input_schema: {
            type: 'object' as const,
            properties: { [tool.input]: { type: 'string' } },
            required: [tool.input],
            additionalProperties: false,
          },
          // Sends long code while it is being written. readCalls() checks it, because the API then does not.
          ...(isAnthropic && { eager_input_streaming: true }),
        },
      ],
    }),
    ...(!isOlderModel && { thinking: { type: 'adaptive' as const, display: 'summarized' as const }, output_config: { effort } }),
    ...(isAnthropic && { cache_control: { type: 'ephemeral' as const } }),
    ...(canFallBack && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
  };

  // Only ever added to: Claude's own messages have to go back exactly as they came.
  const messages: MessageParam[] = history.map(({ role, text }) => ({ role, content: text }));

  async function ask(onStart: () => void): Promise<Message> {
    try {
      const stream = client.beta.messages.stream({ ...request, messages }, { signal });
      stream.on('connect', onStart);
      if (onText) stream.on('text', (text) => onText(text));
      if (onThinking) stream.on('thinking', (text) => onThinking(text));
      return await stream.finalMessage();
    } catch (error) {
      if (error instanceof Anthropic.CredentialsError) throw explain(ai, error, 401);
      throw error;
    }
  }

  return {
    async send(input) {
      messages.push({ role: 'user', content: typeof input === 'string' ? input : input.map(toolResult) });
      const message = await untilWhole(options, ask);
      if (message.content.length) messages.push({ role: 'assistant', content: message.content });
      const text = message.content.map((block) => (block.type === 'text' ? block.text : '')).join('');
      switch (message.stop_reason) {
        case 'tool_use':
          return { text, calls: tool ? readCalls(message, tool.input) : [] };
        case 'end_turn':
        case 'stop_sequence':
          return { text, calls: [] };
        case 'refusal':
          throw new AiProblem('Claude declined to answer this. Ask it in another way.');
        default:
          // Cut off, so a call in this answer may be half finished.
          throw new AiProblem(`Claude stopped before the answer was finished (${message.stop_reason}). Ask something narrower.`);
      }
    },
  };
}

const toolResult = ({ id, output, isError }: Result) => ({
  type: 'tool_result' as const,
  tool_use_id: id,
  content: output || '(no output)',
  ...(isError && { is_error: true }),
});

function readCalls(message: Message, inputName: string): Call[] {
  return message.content.flatMap((block) => {
    if (block.type !== 'tool_use') return [];
    const input = (block.input as Record<string, unknown> | null)?.[inputName];
    if (typeof input === 'string') return [{ id: block.id, input }];
    return [{ id: block.id, input: '', problem: JSON.stringify({ INVALID_JSON: JSON.stringify(block.input) }) }];
  });
}
