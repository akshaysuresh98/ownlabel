/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Asks the server for an analysis and reads the events as they come in. */

import type { PageEvent } from '../../lib/events';

export interface AnalysisRequest {
  generationId: string;
  question: string;
  datasetName: string;
  files?: { name: string; content?: string; gsUri?: string }[];
  /** For a follow-up question. */
  environmentId?: string;
}

const MAX_TRIES = 5;
const RETRY_DELAY = 2000;
const CUT_OFF = 'The connection was lost before the report was finished. Try again.';

/** Browsers only have randomUUID() on secure addresses. */
export const newId = (): string => globalThis.crypto?.randomUUID?.() ?? `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/** The server only lets you go back to, or stop, what this tab started. */
let clientId = '';
function getClientId(): string {
  try {
    clientId ||= sessionStorage.getItem('client-id') ?? '';
  } catch {
    // The storage is switched off, so a reload gets a new id.
  }
  if (!/^[\w-]{8,128}$/.test(clientId)) {
    clientId = newId();
    try {
      sessionStorage.setItem('client-id', clientId);
    } catch {
      // As above.
    }
  }
  return clientId;
}

const post = (path: string, body: object, init?: RequestInit) =>
  fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-client-id': getClientId() }, body: JSON.stringify(body), ...init });

/** Gives each event until the report is there. Throws an error that can be shown when it does not get that far. */
export async function* analyze(request: AnalysisRequest, signal: AbortSignal): AsyncGenerator<PageEvent> {
  const response = await start(request, signal);
  let hasReport = false;
  for await (const event of readEvents(response.body!)) {
    if (event.type === 'error') throw new Error(event.message || 'The analysis failed. Try again.');
    if (event.type === 'report_data') hasReport = true;
    yield event;
  }
  if (!hasReport) throw new Error(CUT_OFF);
}

async function start(request: AnalysisRequest, signal: AbortSignal): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await post('/api/analyze', request, { signal, redirect: 'manual' }).catch((error) => {
      if (signal.aborted) throw error;
      throw new Error('The server could not be reached. Check your connection and try again.');
    });
    // Some hosts redirect while they start the server or renew a sign-in.
    const isRedirect = response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400);
    if (isRedirect && attempt < MAX_TRIES) {
      await wait(RETRY_DELAY, signal);
      continue;
    }
    if (isRedirect) throw new Error('The server kept sending the request elsewhere. Reload the page and try again.');
    if (!response.ok || !response.body) {
      const problem = await response.json().catch(() => null);
      throw new Error(problem?.error || `The server answered with an error (${response.status}). Try again.`);
    }
    if (!response.headers.get('content-type')?.toLowerCase().includes('text/event-stream')) {
      throw new Error('The server gave an answer that this page cannot read. Reload the page and try again.');
    }
    return response;
  }
}

export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<PageEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = done ? '' : lines.pop()!;
      for (const line of lines) {
        const data = /^data: ?(.*)$/.exec(line.trim())?.[1];
        if (data && data !== '[DONE]') yield parse(data);
      }
      if (done) return;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

function parse(data: string): PageEvent {
  try {
    return JSON.parse(data);
  } catch {
    throw new Error(CUT_OFF);
  }
}

function wait(delay: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, delay);
    signal.addEventListener('abort', () => (clearTimeout(timer), reject(signal.reason)), { once: true });
  });
}

/** Tells the server to stop working. The page does not wait for the answer. */
export function cancel(generationId: string): void {
  post('/api/cancel', { generationId }, { keepalive: true }).catch(() => {});
}
