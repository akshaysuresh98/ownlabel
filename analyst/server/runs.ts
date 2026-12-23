/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import type { Request, RequestHandler } from 'express';

const CLIENT_ID = /^[a-zA-Z0-9_-]{8,128}$/;
export const ID = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_REMEMBERED = 500;

/** A map that forgets its oldest entry when it is full. */
class RecentMap<Value> extends Map<string, Value> {
  override set(key: string, value: Value): this {
    this.delete(key);
    super.set(key, value);
    if (this.size > MAX_REMEMBERED) this.delete(this.keys().next().value!);
    return this;
  }
}

/** The page sends a random id with each request, so that nobody can reach someone else's session. */
export function clientIdOf(req: Request): string | null {
  const id = req.get('x-client-id')?.trim() ?? '';
  return CLIENT_ID.test(id) ? id : null;
}

const environmentOwners = new RecentMap<string>();

export function rememberEnvironment(id: string, clientId: string): void {
  environmentOwners.set(id, clientId);
}

export function ownsEnvironment(id: unknown, clientId: string): boolean {
  return typeof id === 'string' && environmentOwners.get(id) === clientId;
}

interface Run {
  clientId: string;
  controller: AbortController;
}

const runs = new RecentMap<Run>();

export function isTakenByAnother(runId: string, clientId: string): boolean {
  const run = runs.get(runId);
  return run !== undefined && run.clientId !== clientId;
}

export function startRun(runId: string | undefined, run: Run): void {
  if (runId) runs.set(runId, run);
}

export function endRun(runId: string | undefined, run: Run): void {
  if (runId && runs.get(runId) === run) runs.delete(runId);
}

/**
 * Stops a run. Closing the page's request also stops it, but some proxies keep
 * the connection to the server open after the visitor has gone.
 */
export const cancelRun: RequestHandler = (req, res) => {
  const clientId = clientIdOf(req);
  const runId = req.body?.generationId;
  const run = typeof runId === 'string' ? runs.get(runId) : undefined;
  if (!clientId || (run && run.clientId !== clientId)) {
    res.status(401).json({ error: 'This analysis belongs to someone else.' });
    return;
  }
  if (!run) {
    res.status(404).json({ error: 'This analysis has already ended.' });
    return;
  }
  run.controller.abort();
  runs.delete(runId);
  res.json({ success: true });
};
