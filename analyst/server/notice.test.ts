/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseAi } from './ai/choose';
import { noticeFor } from './notice';

test('says where the data goes for the AI in use', () => {
  assert.match(noticeFor(chooseAi({ GEMINI_API_KEY: 'k' })).text, /^Your files and question are sent to the Gemini API/);
  const claude = noticeFor(chooseAi({ ANTHROPIC_API_KEY: 'k' }));
  assert.match(claude.text, /your files stay there for a day\. Claude gets your question/);
  assert.equal(claude.links.length, 1);
  const own = noticeFor(chooseAi({ AI_BASE_URL: 'http://localhost:11434/v1', AI_MODEL: 'llama4' }));
  assert.match(own.text, /The model on this server gets your question/);
  assert.deepEqual(own.links, []);
});
