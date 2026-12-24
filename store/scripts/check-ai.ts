/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Asks the shop assistant one real question, to see if Claude answers. */

import { answer } from '../server/assistant';
import { settings } from '../server/env';

const QUESTION = 'What do you sell? Answer in one sentence.';
const { ai } = settings;

if (ai.problem) {
  console.error(`The assistant is not connected to Claude yet. ${ai.problem}`);
  process.exit(1);
}

console.log(`Asking ${[ai.name, ai.model].filter(Boolean).join(', ')}: ${QUESTION}`);
const started = Date.now();
try {
  const text = await answer(ai, [], QUESTION, AbortSignal.timeout(90_000));
  if (!text) throw new Error('The answer was empty.');
  console.log(`\n${text}\n\nIt works. The answer took ${Math.round((Date.now() - started) / 1000)} seconds.`);
  process.exit(0);
} catch (error) {
  console.error(`\nIt does not work yet. ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
