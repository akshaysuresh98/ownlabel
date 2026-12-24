/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type TestContext, after, before, test } from 'node:test';
import { chooseAi } from './choose';
import { startConversation } from './conversation';
import { AiProblem } from './problems';

let folder = '';

// SECURITY: these tests must never reach the real Claude Code, which would use somebody's
// account. So the only folder in the path, besides Windows itself, has a stand-in of that name.
before(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'claude-'));
  const program = path.join(folder, 'stand-in.cjs');
  await writeFile(program, `let text = ''; process.stdin.on('data', (part) => (text += part)).on('end', () => eval(process.env.STAND_IN));`);
  await writeFile(path.join(folder, 'claude.cmd'), `@"${process.execPath}" "${program}" %*\r\n`);
  await writeFile(path.join(folder, 'claude'), `#!/bin/sh\nexec "${process.execPath}" "${program}" "$@"\n`, { mode: 0o755 });
  const { SystemRoot } = process.env;
  process.env.PATH = [folder, ...(SystemRoot ? [path.join(SystemRoot, 'System32')] : [])].join(path.delimiter);
  delete process.env.ANTHROPIC_API_KEY;
});
after(() => rm(folder, { recursive: true, force: true }));

/** A conversation with the stand-in, which runs this code. It has what it was asked in `text`. */
function talkTo(code: string, signal?: AbortSignal) {
  process.env.STAND_IN = code;
  return startConversation({ ai: chooseAi({ ...process.env, AI_PROVIDER: 'claude-code' }), instructions: 'Be brief.', signal });
}

/** Sets these for one test only. */
function setEnv(t: TestContext, values: Record<string, string>) {
  const before = { ...process.env };
  Object.assign(process.env, values);
  t.after(() => {
    for (const name of Object.keys(values)) {
      if (before[name] === undefined) delete process.env[name];
      else process.env[name] = before[name];
    }
  });
}

test('it gets the instructions and the question, and no tools', async () => {
  const code = `const { readFileSync } = require('fs');
    console.log(JSON.stringify({ text, instructions: readFileSync('instructions.md', 'utf8'), options: process.argv.slice(2) }))`;
  const { text, calls } = await talkTo(code).send('Why & "how"?');
  const { options, ...rest } = JSON.parse(text);
  assert.deepEqual(rest, { text: 'Why & "how"?', instructions: 'Be brief.' });
  assert.equal(options[options.indexOf('--tools') + 1], '');
  assert.equal(options[options.indexOf('--setting-sources') + 1], '');
  assert.deepEqual(calls, []);
});

test('later messages carry the whole conversation', async () => {
  const conversation = talkTo(`console.log(text.includes('from="you"') ? text : 'First answer')`);
  await conversation.send('One');
  const { text } = await conversation.send('Two');
  assert.match(text, /<message from="user">\nOne\n<\/message>\n\n<message from="you">\nFirst answer\n<\/message>\n\n<message from="user">\nTwo/);
});

test('it uses its own account, and neither a key nor the Claude Code that started this server', async (t) => {
  setEnv(t, { ANTHROPIC_API_KEY: 'k', CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'cli', SOMETHING_ELSE: 'kept' });
  const { text } = await talkTo(`const { ANTHROPIC_API_KEY, CLAUDECODE, CLAUDE_CODE_ENTRYPOINT, SOMETHING_ELSE } = process.env;
    console.log([ANTHROPIC_API_KEY, CLAUDECODE, CLAUDE_CODE_ENTRYPOINT, SOMETHING_ELSE].join(','))`).send('Hi');
  assert.equal(text, ',,,kept');
});

test('when it fails, it says why and what to do', async (t) => {
  for (const print of ['console.log', 'console.error']) {
    const problem = await talkTo(`${print}('Not logged in'); process.exitCode = 1`).send('Hi').catch((error) => error);
    assert.ok(problem instanceof AiProblem);
    assert.match(problem.message, /^Claude Code did not answer: Not logged in\. If the server is yours, try "claude" in a terminal first\.$/);
  }
  setEnv(t, { ANTHROPIC_API_KEY: 'k' });
  await assert.rejects(talkTo('process.exitCode = 1').send('Hi'), /sign in to Claude Code, or use your key with AI_PROVIDER=claude\.$/);
});

test('an empty answer is a problem too', async () => {
  await assert.rejects(talkTo('').send('Hi'), /^Error: Claude Code did not answer\./);
});

test('it can be stopped', async () => {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 300);
  await assert.rejects(talkTo('setInterval(() => {}, 1000)', stop.signal).send('Hi'), { name: 'AbortError' });
});
