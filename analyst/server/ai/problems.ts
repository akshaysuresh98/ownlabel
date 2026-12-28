/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Options } from './conversation';

/** An error with a message that says what went wrong and what to do about it. */
export class AiProblem extends Error {}

/** A safety check stopped the answer. The same question is usually declined again. */
export class Declined extends AiProblem {}

const MAX_TRIES = 3;

/**
 * Asks Claude's API until an answer arrives whole. Long answers sometimes break
 * off halfway, and then asking again usually helps. `ask` calls `onStart` when
 * the answer begins.
 */
export async function untilWhole<T>({ ai, signal, onText }: Options, ask: (onStart: () => void) => Promise<T>): Promise<T> {
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    let hasStarted = false;
    try {
      return await ask(() => (hasStarted = true));
    } catch (error) {
      if (signal?.aborted || error instanceof AiProblem) throw error;
      const problem = error as ApiError;
      if (!hasStarted || problem.status || wordsOf(problem)) throw explain(problem, ai.model);
      console.warn('[ai] An answer broke off:', error);
    }
    onText?.('\n\n');
  }
  throw new AiProblem('The answer from Claude broke off. Try again.');
}

/** What the SDK adds to its errors. */
interface ApiError extends Error {
  status?: number;
  error?: { message?: unknown; error?: { message?: unknown } };
}

/** Explains an error from Claude's API. There is no status when no answer came. */
export function explain(error: ApiError, model: string, status = error.status): AiProblem {
  const words = wordsOf(error);
  const isYours = 'If the server is yours,';
  if (status === 401 || status === 403) {
    return new AiProblem(`Claude did not accept this server's key. ${isYours} check ANTHROPIC_API_KEY.`);
  }
  if (status === 402 || status === 429 || /credit balance|billing/i.test(words)) {
    return new AiProblem(`Claude refused, because this server's account there has reached a limit. Try again later. ${isYours} check the plan and billing.`);
  }
  if (status === 404) {
    return new AiProblem(`Claude does not know the model "${model}". ${isYours} check AI_MODEL.`);
  }
  if (status && status >= 500) return new AiProblem(`Claude has a problem at the moment (${status}). Try again in a minute.`);
  if (status === undefined && !words) return new AiProblem('Claude could not be reached. Try again in a minute.');
  return new AiProblem(`Claude could not do this: ${(words || error.message).replace(/\s+/g, ' ').slice(0, 300)}`);
}

/** What the API itself said, without the technical details that the SDK adds. */
function wordsOf({ error }: ApiError): string {
  const words = error?.error?.message ?? error?.message;
  return typeof words === 'string' ? words : '';
}
