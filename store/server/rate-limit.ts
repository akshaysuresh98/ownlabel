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
