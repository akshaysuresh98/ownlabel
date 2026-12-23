/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type Brand, brand } from '../brand.config';
import type { Ai } from './ai/choose';

const TERMS: Record<string, { label: string; href: string }[]> = {
  gemini: [
    { label: 'Gemini API terms', href: 'https://ai.google.dev/gemini-api/terms' },
    { label: 'Prohibited use policy', href: 'https://policies.google.com/terms/generative-ai/use-policy' },
  ],
  claude: [{ label: 'Anthropic commercial terms', href: 'https://www.anthropic.com/legal/commercial-terms' }],
  openai: [{ label: 'OpenAI terms and policies', href: 'https://openai.com/policies/' }],
  grok: [{ label: 'xAI terms of service', href: 'https://x.ai/legal/terms-of-service' }],
};

/** What the page says about where the data goes. A notice in brand.config.ts replaces it. */
export function noticeFor(ai: Ai): NonNullable<Brand['notice']> {
  if (brand.notice) return brand.notice;
  const links = TERMS[ai.id] ?? [];
  if (ai.kind === 'gemini') {
    return {
      text: 'Your files and question are sent to the Gemini API when you run an analysis. Depending on the plan, Google may use them to improve its products. Only add data that you have the right to share.',
      links,
    };
  }
  return {
    text: `The analysis runs on this server, and your files stay there for a day. ${ai.name.charAt(0).toUpperCase()}${ai.name.slice(1)} gets your question, a description of each column, a few example rows and whatever the analysis prints. Only add data that you have the right to share.`,
    links,
  };
}
