/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { RequestHandler } from 'express';

/**
 * A small in-memory limit per visitor, enough to stop one person from using up
 * the shop's API quota. Use a shared store if you run more than one server.
 */
export function rateLimit({ limit, windowMs }: { limit: number; windowMs: number }): RequestHandler {
  const visits = new Map<string, number[]>();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip ?? 'unknown';
    const recent = (visits.get(key) ?? []).filter((time) => now - time < windowMs);
    if (recent.length >= limit) {
      res.status(429).json({ error: 'too_many_messages' });
      return;
    }
    // Re-adding the key keeps the map in order of last use, so the oldest visitor is dropped first.
    visits.delete(key);
    visits.set(key, [...recent, now]);
    if (visits.size > 5000) visits.delete(visits.keys().next().value!);
    next();
  };
}

/**
 * Counts everyone's questions of a day together, so that a busy day cannot get
 * expensive. Gives false once the limit is reached. A restart starts the count again.
 */
export function dailyLimit(limit: number | null, now = () => new Date()): () => boolean {
  let day = '';
  let used = 0;
  return () => {
    if (limit === null) return true;
    const today = now().toISOString().slice(0, 10);
    if (today !== day) [day, used] = [today, 0];
    if (used >= limit) return false;
    used++;
    return true;
  };
}

/** Reads DAILY_QUOTA_LIMIT. `none` switches the limit off, and a slip of the pen leaves the usual one in place. */
export function readDailyLimit(value: string | undefined, usual: number | null): number | null {
  const text = value?.trim().toLowerCase() ?? '';
  if (text === 'none') return null;
  return /^\d+$/.test(text) ? Number(text) : usual;
}
