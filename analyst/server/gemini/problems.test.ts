/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explainApiError, explainDownloadError } from './problems';

const body = (message: string) => JSON.stringify({ error: { message } });

test('a used-up key, a bad key and an expired session each get their own advice', () => {
  assert.match(explainApiError(429, '', false).message, /reached its limit/);
  assert.match(explainApiError(400, body('RESOURCE_EXHAUSTED'), false).message, /reached its limit/);
  assert.match(explainApiError(400, body('API key not valid.'), false).message, /GEMINI_API_KEY/);
  assert.match(explainApiError(404, body('Environment not found'), true).message, /has expired/);
});

test('a first question cannot have an expired session', () => {
  assert.match(explainApiError(404, body('Model not found'), false).message, /Model not found/);
});

test('other errors keep what Gemini said, and never show raw HTML', () => {
  assert.equal(explainApiError(400, body('Bad input.'), false).message, 'Gemini could not do this: Bad input.');
  assert.equal(explainApiError(502, '<html>Bad gateway</html>', false).message, 'Gemini answered with an error (502). Try again.');
  assert.match(explainDownloadError(500, '').message, /^The report could not be collected\./);
});
