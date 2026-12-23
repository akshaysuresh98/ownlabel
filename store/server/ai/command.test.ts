/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseAi } from './choose';
import { splitCommand } from './command';
import { startConversation } from './conversation';
import { AiProblem } from './problems';

/** A conversation with a small program, which gets the prompt as `text`. */
function talkTo(program: string, signal?: AbortSignal) {
  const code = `let text = ''; process.stdin.on('data', (part) => (text += part)).on('end', () => { ${program} });`;
  const ai = { ...chooseAi({}), id: 'command', name: 'the program', kind: 'command' as const, command: [process.execPath, '-e', code] };
  return startConversation({ ai, instructions: 'Be brief.', signal });
}

test('quotes keep words together', () => {
  assert.deepEqual(splitCommand(`run "C:\\My Programs\\ai.exe" --name 'a b' -x ""`), ['run', 'C:\\My Programs\\ai.exe', '--name', 'a b', '-x', '']);
});

test('the program reads the instructions and the question, and what it prints is the answer', async () => {
  const reply = await talkTo(`console.log('\\u001b[32m' + text.toUpperCase() + '\\u001b[0m')`).send('Why & "how"?');
  assert.deepEqual(reply, { text: 'BE BRIEF.\n\nWHY & "HOW"?', calls: [] });
});

test('later messages carry the whole conversation', async () => {
  const conversation = talkTo(`console.log(text.includes('from="you"') ? text : 'First answer')`);
  await conversation.send('One');
  const { text } = await conversation.send('Two');
  assert.match(text, /<message from="user">\nOne\n<\/message>\n\n<message from="you">\nFirst answer\n<\/message>\n\n<message from="user">\nTwo/);
});

test('a program that fails says why', async () => {
  const problem = await talkTo(`console.error('model not found'); process.exitCode = 1`).send('Hi').catch((error) => error);
  assert.ok(problem instanceof AiProblem);
  assert.match(problem.message, /^The program did not answer: model not found/);
});

test('a program that says nothing is a problem too', async () => {
  await assert.rejects(talkTo('').send('Hi'), /The program did not answer\./);
});

test('it can be stopped', async () => {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 300);
  await assert.rejects(talkTo('setInterval(() => {}, 1000)', stop.signal).send('Hi'), { name: 'AbortError' });
});
