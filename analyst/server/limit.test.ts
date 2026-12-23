/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { DailyLimit } from './limit';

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
