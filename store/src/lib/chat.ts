/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

const PROBLEMS: Record<string, string> = {
  not_configured: import.meta.env.DEV
    ? 'The assistant is not connected to Claude yet. Ask Claude Code to connect it, or look into .env.example. Then restart the server.'
    : 'The assistant is not available right now. Everything else in the shop still works.',
  too_many_messages: 'That was a lot of questions at once. Wait a minute, then send this one again.',
  daily_limit: 'The assistant has answered all the questions it can today. It is back tomorrow, and everything else in the shop still works.',
  declined: 'The assistant declined to answer this. Ask it in another way, or ask about something else.',
};

const FALLBACK = 'That question did not get through. Try sending it again.';

/** Sends one message. If it fails, the error message is ready to show to the shopper. */
export async function sendChatMessage(history: ChatTurn[], message: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${import.meta.env.BASE_URL}api/chat-message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ history, message }),
    });
  } catch {
    throw new Error(FALLBACK);
  }
  const body: { text?: string; error?: string } = await response.json().catch(() => ({}));
  if (!response.ok || !body.text) throw new Error(PROBLEMS[body.error ?? ''] ?? FALLBACK);
  return body.text;
}
