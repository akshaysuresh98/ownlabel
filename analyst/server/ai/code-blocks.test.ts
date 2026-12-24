/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseAi } from './choose';
import { findBlock, withCodeBlocks } from './code-blocks';
import type { Options } from './conversation';

test('finds the first block of code and the words before it', () => {
  const { text, code } = findBlock('Let me look.\n\n```python\nprint(1)\n\nprint(2)\n```\nOutput: 1 2\n```python\nprint(3)\n```', 'python');
  assert.equal(text, 'Let me look.\n\n');
  assert.equal(code, 'print(1)\n\nprint(2)');
});

test('knows the short name, and a block that was never closed', () => {
  assert.equal(findBlock('```py\nprint(1)\n```', 'python').code, 'print(1)');
  assert.equal(findBlock('```python\nprint(1)', 'python').code, 'print(1)');
});

test('other blocks and answers without one are only words', () => {
  for (const answer of ['All done.', '```json\n{}\n```', 'Use ```python in a sentence']) {
    assert.deepEqual(findBlock(answer, 'python'), { text: answer, code: null, end: answer.length });
  }
});

test('runs a whole conversation, and forgets what Claude made up', async () => {
  const seen: Options[] = [];
  const heard: string[] = [];
  const answers = ['Looking.\n```python\nprint(6 * 7)\n```\nOutput: 41', 'It is 42.'];
  const conversation = withCodeBlocks(
    { ai: chooseAi({}), instructions: 'Be brief.', tool: { name: 'python', description: 'Runs Python.', input: 'code' }, onText: (text) => heard.push(text) },
    (options) => ({
      async send(message) {
        seen.push({ ...options, history: [...options.history!, { role: 'user', text: String(message) }] });
        const text = answers.shift()!;
        options.onText?.(text);
        return { text, calls: [] };
      },
    }),
  );

  const first = await conversation.send('What is 6 times 7?');
  assert.deepEqual(first, { text: 'Looking.\n', calls: [{ id: 'block', input: 'print(6 * 7)' }] });
  const second = await conversation.send([{ id: 'block', output: '42' }]);
  assert.deepEqual(second, { text: 'It is 42.', calls: [] });
  assert.deepEqual(heard, ['Looking.\n', 'It is 42.'], 'the reader gets the words, without the code and the guess');

  assert.match(seen[0].instructions, /^Be brief\.[\s\S]*Runs Python\.[\s\S]*```python/);
  assert.equal(seen[0].tool, undefined);
  assert.deepEqual(seen[1].history, [
    { role: 'user', text: 'What is 6 times 7?' },
    { role: 'assistant', text: 'Looking.\n```python\nprint(6 * 7)\n```' },
    { role: 'user', text: 'Output:\n\n42' },
  ]);
});
