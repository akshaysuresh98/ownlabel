/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { PageEvent } from '../lib/events';
import { settings } from './env';
import { geminiEngine } from './gemini/engine';
import type { Problem } from './problems';
import { pythonEngine } from './python/engine';
import type { AnalyzeRequest } from './request';

export interface Job extends AnalyzeRequest {
  /** Where the visitor's browser found this server. */
  serverUrl: string | null;
  signal: AbortSignal;
  send(event: PageEvent): void;
  /** Has to be called with the id of the workspace, which a follow-up question comes back with. */
  useEnvironment(id: string | undefined): void;
}

export interface Outcome {
  /** Everything in the workspace at the end, or null if it could not be read. */
  files: Map<string, Buffer> | null;
  /** What the AI said, without its code. */
  text: string;
  isReportSaved: boolean;
  /** The connection to the AI broke off, so the work may be unfinished. */
  isCutShort: boolean;
  /** Why there are no files. */
  problem?: Problem;
}

/**
 * A way to run an analysis. Gemini comes with a sandbox at Google. For every
 * other AI, the Python runs in a locked-down process on this server.
 */
export interface Engine {
  name: string;
  /** What has to be done before it can run. Null when it is ready. */
  problem: string | null;
  /** Work that can be done before the first question. */
  prepare?(): Promise<void>;
  run(job: Job): Promise<Outcome>;
}

export const engine: Engine = settings.ai.kind === 'gemini' ? geminiEngine(settings.ai) : pythonEngine(settings.ai);
