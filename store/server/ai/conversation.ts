/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** A conversation with Claude. The rest of the server does not know which way it goes. */

import type { Ai } from './choose';
import { claude } from './claude';
import { claudeCode } from './claude-code';
import { withCodeBlocks } from './code-blocks';

export interface Message {
  role: 'user' | 'assistant';
  text: string;
}

/** Something that Claude can ask the server to do. It has one input, which is text. */
export interface Tool {
  name: string;
  description: string;
  input: string;
}

export interface Call {
  id: string;
  input: string;
  /** Set when the call cannot be used. Claude should get this back as the result. */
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
  /** How long to think. Claude Code decides that itself. */
  effort?: 'low' | 'medium';
  /** The most that one answer may cost, in tokens, with its thinking. Claude Code decides that itself. */
  maxTokens?: number;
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
    case 'claude-code':
      return tool ? withCodeBlocks(options, claudeCode) : claudeCode(options);
    default:
      throw new Error('This server is not connected to Claude yet.');
  }
}
