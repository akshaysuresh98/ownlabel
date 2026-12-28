/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Request, Response } from 'express';
import { dailyLimit, rateLimit, readDailyLimit } from './rate-limit';

test('one visitor has to wait, and the others do not', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const handler = rateLimit({ limit: 2, windowMs: 60_000 });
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

test('everyone together stops at the limit of the day, and starts again the next day', () => {
  let day = '2026-01-31T23:00:00Z';
  const isLeft = dailyLimit(2, () => new Date(day));
  assert.deepEqual([isLeft(), isLeft(), isLeft()], [true, true, false]);
  day = '2026-02-01T00:30:00Z';
  assert.equal(isLeft(), true);
  assert.equal(dailyLimit(0)(), false);
  assert.equal(dailyLimit(null)(), true);
});

test('only the word none switches the limit off', () => {
  const read = (value?: string) => readDailyLimit(value, 200);
  assert.deepEqual([read(), read(''), read(' 50 '), read('0'), read('None')], [200, 200, 50, 0, null]);
  for (const slip of ['fifty', '-1', '1e9', '5 0']) assert.equal(read(slip), 200, slip);
});
