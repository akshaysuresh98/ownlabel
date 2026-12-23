/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { Problem } from '../problems';

const EXPIRED = 'This session has expired, so its data is gone. Start a new analysis with the same files.';

/** Explains an error from the Gemini API: what happened, and what to do about it. */
export function explainApiError(status: number, body: string, isFollowUp: boolean): Problem {
  let message = '';
  try {
    message = String(JSON.parse(body)?.error?.message ?? '');
  } catch {
    // Not JSON, for example an error page from a proxy.
  }
  const text = `${body} ${message}`.toLowerCase();
  const says = (...phrases: string[]) => phrases.some((phrase) => text.includes(phrase));

  if (status === 429 || says('quota', 'too_many_requests', 'resource_exhausted')) {
    return new Problem(
      `The Gemini key on this server has reached its limit. Wait a while, then try again. If the server is yours, check the key's plan and billing.`,
      429,
    );
  }
  if ([401, 403].includes(status) || says('api key not valid', 'api_key_invalid')) {
    return new Problem("Gemini did not accept this server's key. If the server is yours, check GEMINI_API_KEY.", 502);
  }
  if (isFollowUp && (status === 404 || says('not_found', 'environment not found', 'not found or not accessible'))) {
    return new Problem(EXPIRED, 404);
  }
  return new Problem(message ? `Gemini could not do this: ${message}` : `Gemini answered with an error (${status}). Try again.`, 502);
}

/** Explains why the finished report could not be collected from the sandbox. */
export function explainDownloadError(status: number, body: string): Problem {
  const problem = explainApiError(status, body, true);
  return problem.message === EXPIRED ? problem : new Problem(`The report could not be collected. ${problem.message}`, 502);
}
