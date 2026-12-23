/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { GoogleGenAI } from '@google/genai';
import { brand } from '../brand.config';
import { PRODUCTS, fullName } from '../content/catalog';
import { formatMoney } from '../lib/format';
import type { Ai } from './ai/choose';
import { type Message, startConversation } from './ai/conversation';

export const LIMITS = { messageLength: 1000, historyTurns: 20 };

/** Answers a shopper with the AI that this server is set up for. */
export async function answer(ai: Ai, history: Message[], message: string, signal: AbortSignal): Promise<string> {
  const instructions = assistantInstructions();
  if (ai.kind !== 'gemini') {
    const reply = await startConversation({ ai, instructions, history, effort: 'low', signal }).send(message);
    return reply.text;
  }
  const chat = new GoogleGenAI({ apiKey: ai.key }).chats.create({
    model: ai.model || 'gemini-3.5-flash-lite',
    config: { systemInstruction: instructions, abortSignal: signal },
    history: history.map(({ role, text }) => ({ role: role === 'user' ? 'user' : 'model', parts: [{ text }] })),
  });
  const reply = await chat.sendMessage({ message });
  return reply.text ?? '';
}

/**
 * The instructions are written here, on the server. The browser only sends the
 * conversation, so nobody can use the shop's AI for something else.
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
