/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseAi } from './ai/choose';
import { noticeFor } from './notice';

test('says where the data goes, with the terms that go with a key', () => {
  const notice = noticeFor(chooseAi({ ANTHROPIC_API_KEY: 'k' }));
  assert.match(notice.text, /your files stay there for a day\. Claude gets your question/);
  assert.deepEqual(notice.links.map(({ label }) => label), ['Anthropic commercial terms']);
  // Claude Code answers with the account of the person who is looking at the page.
  assert.deepEqual(noticeFor(chooseAi({ AI_PROVIDER: 'claude-code' })).links, []);
});
