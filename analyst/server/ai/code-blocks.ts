/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Conversation, Message, Options } from './conversation';

const howTo = (name: string, description: string) => `

## How to use ${name}
${description}

You have no other tools, and you cannot see or change any files yourself. To run ${name}, end your answer with one block that looks like this, and write nothing after it:

\`\`\`${name}
print("your code")
\`\`\`

You get its output in the next message. Leave the block out only when the work is finished.`;

/**
 * A tool for Claude Code, which can only write text here. It puts the code in a
 * block at the end of its answer, and the output goes back as an ordinary message.
 */
export function withCodeBlocks(options: Options, start: (options: Options) => Conversation): Conversation {
  const tool = options.tool!;
  const instructions = options.instructions + howTo(tool.name, tool.description);
  const history: Message[] = [...(options.history ?? [])];
  return {
    async send(input) {
      const message =
        typeof input === 'string'
          ? input
          : input.map(({ output, isError }) => `${isError ? 'That failed' : 'Output'}:\n\n${output || '(no output)'}`).join('\n\n');
      const reply = await start({ ...options, instructions, tool: undefined, history: [...history], onText: undefined }).send(message);
      // Anything after the block is a guess at its output, so it is left out.
      const { text, code, end } = findBlock(reply.text, tool.name);
      if (text) options.onText?.(text);
      history.push({ role: 'user', text: message }, { role: 'assistant', text: reply.text.slice(0, end) });
      return { text, calls: code === null ? [] : [{ id: 'block', input: code }] };
    },
  };
}

/** The first block of code in an answer, the words before it, and where it ends. */
export function findBlock(answer: string, language: string): { text: string; code: string | null; end: number } {
  const block = new RegExp(`^[ \\t]*\`\`\`(?:${language}|py)[^\\n]*\\n([\\s\\S]*?)(?:^[ \\t]*\`\`\`[ \\t]*$|(?![\\s\\S]))`, 'im').exec(answer);
  if (!block) return { text: answer, code: null, end: answer.length };
  return { text: answer.slice(0, block.index), code: block[1].trimEnd(), end: block.index + block[0].length };
}
