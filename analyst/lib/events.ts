/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** What the server and the page say to each other. */

import type { AnalysisReport } from './report';

/** What the page receives, one per line, while an analysis runs. */
export type PageEvent =
  | { type: 'info'; message: string }
  | { type: 'session'; environmentId: string }
  | { type: 'thinking' | 'text'; text: string }
  | { type: 'tool_call'; name: string; arguments: unknown }
  | { type: 'tool_result'; name?: string; result: string }
  | { type: 'report_data'; data: AnalysisReport }
  | { type: 'error'; message: string }
  | { type: 'status'; status: 'completed' };

/** The answer of /api/status. */
export interface ServerStatus {
  ready: boolean;
  /** What has to be done before it can run an analysis. */
  problem: string | null;
  /** The name of the AI in use. */
  ai: string;
  /** Where the data goes. */
  notice: { text: string; links: { label: string; href: string }[] };
  used: number;
  limit: number | null;
}
