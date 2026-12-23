/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The same conversation with any AI. The rest of the server does not know which one answers. */

import type { Ai } from './choose';
import { claude } from './claude';
import { withCodeBlocks } from './code-blocks';
import { command } from './command';
import { NoToolsError, compatible } from './compatible';
import { responses } from './responses';

export interface Message {
  role: 'user' | 'assistant';
  text: string;
}

/** Something that the AI can ask the server to do. It has one input, which is text. */
export interface Tool {
  name: string;
  description: string;
  input: string;
}

export interface Call {
  id: string;
  input: string;
  /** Set when the call cannot be used. The AI should get this back as the result. */
  problem?: string;
}

export interface Result {
  id: string;
  output: string;
  isError?: boolean;
}

export interface Reply {
  text: string;
  calls: Call[];
}

export interface Options {
  ai: Ai;
  instructions: string;
  /** What was said before, oldest first. */
  history?: Message[];
  tool?: Tool;
  /** How long to think, for services that let you choose. */
  effort?: 'low' | 'medium';
  signal?: AbortSignal;
  onText?(text: string): void;
  onThinking?(text: string): void;
}

export interface Conversation {
  /** Sends a message, or the results of the calls in the last reply. */
  send(input: string | Result[]): Promise<Reply>;
}

export function startConversation(options: Options): Conversation {
  const { ai, tool } = options;
  switch (ai.kind) {
    case 'claude':
      return claude(options);
    case 'responses':
      return responses(options);
    case 'compatible':
      return tool ? withToolsIfPossible(options) : compatible(options);
    case 'command':
      return tool ? withCodeBlocks(options, command) : command(options);
    default:
      throw new Error(`There is no conversation with ${ai.name} here.`);
  }
}

/** Many models that run on your own computer cannot call tools. The service says so at the first message. */
function withToolsIfPossible(options: Options): Conversation {
  let conversation = compatible(options);
  let isFirst = true;
  return {
    async send(input) {
      try {
        return await conversation.send(input);
      } catch (error) {
        if (!isFirst || !(error instanceof NoToolsError)) throw error;
        conversation = withCodeBlocks(options, compatible);
        return await conversation.send(input);
      } finally {
        isFirst = false;
      }
    },
  };
}
