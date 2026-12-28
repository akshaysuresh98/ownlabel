/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import type { Request, Response } from 'express';
import { DailyLimit, readDailyLimit, visitorLimit } from './limit';

const folder = mkdtempSync(path.join(os.tmpdir(), 'analyst-limit-'));
after(() => rmSync(folder, { recursive: true }));

test('stops at the limit, survives a restart and starts again the next day', () => {
  const file = path.join(folder, 'new', 'count.json');
  let day = '2025-03-31T23:00:00Z';
  const limit = () => new DailyLimit(2, file, () => new Date(day));
  assert.deepEqual([limit().take(), limit().take(), limit().take()], [true, true, false]);
  assert.equal(limit().used, 2);
  day = '2025-04-01T00:30:00Z';
  assert.equal(limit().used, 0);
  assert.equal(limit().take(), true);
});

test('without a limit nothing is counted, and a damaged file does not lock anyone out', () => {
  assert.equal(new DailyLimit(null, path.join(folder, 'none.json')).take(), true);
  const file = path.join(folder, 'broken.json');
  writeFileSync(file, '{');
  assert.equal(new DailyLimit(1, file).take(), true);
  assert.equal(new DailyLimit(0, path.join(folder, 'zero.json')).take(), false);
});

test('only the word none switches the limit off', () => {
  const read = (value?: string) => readDailyLimit(value, 50);
  assert.deepEqual([read(), read(''), read(' 5 '), read('0'), read('None')], [50, 50, 5, 0, null]);
  for (const slip of ['fifty', '-1', '1e9', '5 0']) assert.equal(read(slip), 50, slip);
});

test('one visitor has to wait, and the others do not', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const handler = visitorLimit({ limit: 2, windowMs: 60_000 });
  /** What a visitor from this address gets: 200, or the status of the limit. */
  const visit = (ip: string) => {
    let status = 0;
    const res = { status: (code: number) => ((status = code), res), json: () => res } as unknown as Response;
    handler({ ip } as Request, res, () => (status = 200));
    return status;
  };
  assert.deepEqual([visit('a'), visit('a'), visit('a'), visit('b')], [200, 200, 429, 200]);
  t.mock.timers.tick(60_000);
  assert.equal(visit('a'), 200);
});
