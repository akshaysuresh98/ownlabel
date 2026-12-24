/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type Brand, brand } from '../brand.config';
import type { Ai } from './ai/choose';

/** What the page says about where the data goes. A notice in brand.config.ts replaces it. */
export function noticeFor(ai: Ai): NonNullable<Brand['notice']> {
  return (
    brand.notice ?? {
      text: 'The analysis runs on this server, and your files stay there for a day. Claude gets your question, a description of each column, a few example rows and whatever the analysis prints. Only add data that you have the right to share.',
      links: ai.kind === 'claude' ? [{ label: 'Anthropic commercial terms', href: 'https://www.anthropic.com/legal/commercial-terms' }] : [],
    }
  );
}
