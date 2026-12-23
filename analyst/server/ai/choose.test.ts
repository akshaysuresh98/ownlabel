/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseAi } from './choose';

const PATH = process.env.PATH ?? process.env.Path;

test('without any settings, it says what to add', () => {
  const ai = chooseAi({});
  assert.equal(ai.kind, 'none');
  assert.match(ai.problem!, /GEMINI_API_KEY.*ANTHROPIC_API_KEY.*OPENAI_API_KEY.*XAI_API_KEY/);
});

test('a key is enough to choose its service', () => {
  const chosen = (env: NodeJS.ProcessEnv) => {
    const { id, kind, problem } = chooseAi(env);
    return [id, kind, problem];
  };
  assert.deepEqual(chosen({ GEMINI_API_KEY: 'k' }), ['gemini', 'gemini', null]);
  assert.deepEqual(chosen({ ANTHROPIC_API_KEY: 'k' }), ['claude', 'claude', null]);
  assert.deepEqual(chosen({ OPENAI_API_KEY: 'k' }), ['openai', 'responses', null]);
  assert.deepEqual(chosen({ XAI_API_KEY: 'k' }), ['grok', 'responses', null]);
  assert.deepEqual(chosen({ XAI_API_KEY: 'k', GEMINI_API_KEY: 'k' }), ['gemini', 'gemini', null]);
  assert.deepEqual(chosen({ GEMINI_API_KEY: ' ' }), ['', 'none', chooseAi({}).problem]);
});

test('AI_PROVIDER goes before any key, under either name', () => {
  assert.equal(chooseAi({ AI_PROVIDER: 'Claude', GEMINI_API_KEY: 'k' }).id, 'claude');
  for (const [name, id] of Object.entries({ anthropic: 'claude', chatgpt: 'openai', xai: 'grok', google: 'gemini' })) {
    assert.equal(chooseAi({ AI_PROVIDER: name }).id, id);
  }
  assert.match(chooseAi({ AI_PROVIDER: 'openai' }).problem!, /^OPENAI_API_KEY is empty/);
  assert.match(chooseAi({ AI_PROVIDER: 'nonsense' }).problem!, /"nonsense".*gemini, claude, openai, grok, compatible, claude-code, codex/);
});

test('Claude may use a sign-in on this computer in place of a key', () => {
  assert.equal(chooseAi({ AI_PROVIDER: 'claude' }).problem, null);
});

test('any service that speaks the Chat Completions API', () => {
  const service = chooseAi({ AI_BASE_URL: 'https://api.mistral.ai/v1/', AI_MODEL: 'mistral-large', AI_API_KEY: 'k' });
  assert.deepEqual([service.kind, service.name, service.url, service.key], ['compatible', 'mistral.ai', 'https://api.mistral.ai/v1', 'k']);
  assert.equal(chooseAi({ AI_BASE_URL: 'http://localhost:11434/v1', AI_MODEL: 'llama4' }).name, 'the model on this server');
  assert.match(chooseAi({ AI_BASE_URL: 'http://localhost:11434/v1' }).problem!, /AI_MODEL/);
});

test('any program on the command line', () => {
  const env = { PATH, PATHEXT: process.env.PATHEXT, AI_COMMAND: 'node "my file.js" --fast' };
  assert.deepEqual(chooseAi(env).command, ['node', 'my file.js', '--fast']);
  assert.deepEqual([chooseAi(env).name, chooseAi(env).problem], ['node', null]);
  assert.match(chooseAi({ ...env, AI_COMMAND: 'no-such-program run' }).problem!, /"no-such-program" was not found/);
  assert.match(chooseAi({ PATH: '', AI_PROVIDER: 'claude-code' }).problem!, /"claude" was not found/);
});
