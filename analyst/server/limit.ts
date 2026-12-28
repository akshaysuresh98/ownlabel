/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { RequestHandler } from 'express';

/** Counts today's analyses, in a file so that a restart does not start the count again. */
export class DailyLimit {
  constructor(
    readonly limit: number | null,
    private readonly file: string,
    private readonly now = () => new Date(),
  ) {}

  private today(): string {
    return this.now().toISOString().slice(0, 10);
  }

  get used(): number {
    try {
      const saved = JSON.parse(readFileSync(this.file, 'utf8'));
      return saved.day === this.today() ? Number(saved.used) || 0 : 0;
    } catch {
      return 0; // There is no count yet.
    }
  }

  /** Counts one more analysis. False if today's limit has been reached. */
  take(): boolean {
    if (this.limit === null) return true;
    const { used } = this;
    if (used >= this.limit) return false;
    mkdirSync(path.dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify({ day: this.today(), used: used + 1 }));
    return true;
  }
}

/** Reads DAILY_QUOTA_LIMIT. `none` switches the limit off, and a slip of the pen leaves the usual one in place. */
export function readDailyLimit(value: string | undefined, usual: number | null): number | null {
  const text = value?.trim().toLowerCase() ?? '';
  if (text === 'none') return null;
  return /^\d+$/.test(text) ? Number(text) : usual;
}

/** Keeps one visitor from using up the day for everyone. It is in memory, so each server counts for itself. */
export function visitorLimit({ limit, windowMs }: { limit: number; windowMs: number }): RequestHandler {
  const visits = new Map<string, number[]>();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip ?? 'unknown';
    const recent = (visits.get(key) ?? []).filter((time) => now - time < windowMs);
    if (recent.length >= limit) {
      res.status(429).json({ error: 'That was a lot of questions at once. Wait a few minutes, then try again.' });
      return;
    }
    // Re-adding the key keeps the map in order of last use, so the oldest visitor is dropped first.
    visits.delete(key);
    visits.set(key, [...recent, now]);
    if (visits.size > 5000) visits.delete(visits.keys().next().value!);
    next();
  };
}
