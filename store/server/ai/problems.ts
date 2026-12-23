/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Ai } from './choose';
import type { Options } from './conversation';

/** An error with a message that says what went wrong and what to do about it. */
export class AiProblem extends Error {
  constructor(message: string) {
    super(message.charAt(0).toUpperCase() + message.slice(1));
  }
}

const MAX_TRIES = 3;

/**
 * Asks for an answer until it arrives whole. Long answers sometimes break off
 * halfway, and then asking again usually helps.
 *
 * `ask` calls `onStart` when the answer begins. It returns null for half an answer.
 */
export async function untilWhole<T>({ ai, signal, onText }: Options, ask: (onStart: () => void) => Promise<T | null>): Promise<T> {
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    let hasStarted = false;
    try {
      const answer = await ask(() => (hasStarted = true));
      if (answer) return answer;
    } catch (error) {
      if (signal?.aborted || error instanceof AiProblem) throw error;
      const problem = error as ServiceError;
      if (!hasStarted || problem.status || wordsOf(problem)) throw explain(ai, problem);
      console.warn(`[ai] An answer from ${ai.name} broke off:`, error);
    }
    onText?.('\n\n');
  }
  throw new AiProblem(`The answer from ${ai.name} broke off. Try again.`);
}

/** The libraries of the AI services add these to their errors. */
interface ServiceError extends Error {
  status?: number;
  error?: { message?: unknown; error?: { message?: unknown } };
}

/** Explains an error from an AI service. There is no status when no answer came. */
export function explain(ai: Ai, error: ServiceError, status = error.status): AiProblem {
  const { name, model, keyName } = ai;
  const words = wordsOf(error);
  const isYours = 'If the server is yours,';
  if (status === 401 || status === 403) {
    return new AiProblem(`${name} did not accept this server's key. ${isYours} check ${keyName}.`);
  }
  if (status === 402 || status === 429 || /credit balance|billing/i.test(words)) {
    return new AiProblem(`${name} refused, because this server's account there has reached a limit. Try again later. ${isYours} check the plan and billing.`);
  }
  if (status === 404) {
    return new AiProblem(`${name} does not know the model "${model}". ${isYours} check AI_MODEL.`);
  }
  if (status && status >= 500) return new AiProblem(`${name} has a problem at the moment (${status}). Try again in a minute.`);
  if (status === undefined && !words) return new AiProblem(`${name} could not be reached. Try again in a minute.`);
  return new AiProblem(`${name} could not do this: ${(words || error.message).replace(/\s+/g, ' ').slice(0, 300)}`);
}

/** What the service itself said, without the technical details that the libraries add. */
function wordsOf({ error }: ServiceError): string {
  const words = error?.error?.message ?? error?.message;
  return typeof words === 'string' ? words : '';
}
