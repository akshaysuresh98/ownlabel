/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { brand } from '../brand.config';
import { PRODUCTS, fullName } from '../content/catalog';
import { formatMoney } from '../lib/format';
import type { Ai } from './ai/choose';
import { type Message, startConversation } from './ai/conversation';

/** What one question can cost. The tokens include the thinking, and an answer here needs a few hundred. */
export const LIMITS = { messageLength: 1000, historyTurns: 20, answerTokens: 8000 };

/** Answers a shopper. */
export async function answer(ai: Ai, history: Message[], message: string, signal: AbortSignal): Promise<string> {
  const reply = await startConversation({ ai, instructions: assistantInstructions(), history, effort: 'low', maxTokens: LIMITS.answerTokens, signal }).send(message);
  return reply.text;
}

/**
 * The instructions are written here, on the server. The browser only sends the
 * conversation, so nobody can use the shop's assistant for something else.
 */
export function assistantInstructions(): string {
  const products = PRODUCTS.map(
    (product) =>
      `- ${fullName(product)} (${formatMoney(product.price)}, ${product.category}): ${product.description} ` +
      `Features: ${product.features.join('; ')}. Made of: ${product.back.madeOf}.` +
      (product.sizes ? ` Sizes: ${product.sizes.join(', ')}.` : ''),
  );
  return [
    `You are the shop assistant for "${brand.name}". ${brand.assistant.voice}`,
    'These are the only products the shop sells:',
    ...products,
    'Answer questions about these products and help people choose. Keep replies under three sentences, in plain text without Markdown.',
    'If a detail is not listed above, say you do not know. Never invent specifications, discounts, stock levels or delivery dates.',
    'If someone asks for something the shop does not sell, say so and suggest the closest product, if there is one.',
  ].join('\n');
}

/** Turns whatever the browser sent into a safe, short history that starts with the shopper. */
export function cleanHistory(input: unknown): Message[] {
  if (!Array.isArray(input)) return [];
  const turns = input
    .filter(
      (turn): turn is Message =>
        (turn?.role === 'user' || turn?.role === 'assistant') &&
        typeof turn.text === 'string' &&
        turn.text.trim() !== '',
    )
    .slice(-LIMITS.historyTurns);
  const firstUser = turns.findIndex((turn) => turn.role === 'user');
  if (firstUser === -1) return [];
  return turns
    .slice(firstUser)
    .map(({ role, text }) => ({ role, text: text.slice(0, LIMITS.messageLength) }));
}
