/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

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
