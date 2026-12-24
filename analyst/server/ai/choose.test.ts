/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseAi } from './choose';

test('without any settings, it says what to do', () => {
  const { kind, problem } = chooseAi({});
  assert.equal(kind, 'none');
  assert.match(problem!, /Claude Code.*ANTHROPIC_API_KEY.*\.env\.local/);
  assert.equal(chooseAi({ ANTHROPIC_API_KEY: ' ' }).kind, 'none');
});

test("a key is enough for Claude's API", () => {
  assert.deepEqual(chooseAi({ ANTHROPIC_API_KEY: 'k' }), { kind: 'claude', name: 'Claude', model: 'claude-opus-5-6', problem: null });
  assert.equal(chooseAi({ ANTHROPIC_API_KEY: 'k', AI_MODEL: 'claude-haiku-5-5' }).model, 'claude-haiku-5-5');
});

test('a sign-in on this computer can take the place of a key', () => {
  const { kind, problem } = chooseAi({ AI_PROVIDER: 'Claude' });
  assert.deepEqual([kind, problem], ['claude', null]);
});

test('Claude Code goes before a key, and has to be installed', () => {
  const { kind, model, problem } = chooseAi({ PATH: '', AI_PROVIDER: 'claude-code', ANTHROPIC_API_KEY: 'k' });
  assert.deepEqual([kind, model], ['claude-code', '']);
  assert.match(problem!, /"claude" was not found/);
});

test('any other name is a mistake', () => {
  assert.match(chooseAi({ AI_PROVIDER: 'nonsense', ANTHROPIC_API_KEY: 'k' }).problem!, /"nonsense".*claude-code or claude/);
});
