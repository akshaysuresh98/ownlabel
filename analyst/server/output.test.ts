/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';

// The files go into ./output, so work in a folder of its own.
const home = process.cwd();
const folder = mkdtempSync(path.join(tmpdir(), 'analyst-'));
process.chdir(folder);
const { loadWorkspace, removeOldOutput, saveCharts, saveWorkspace } = await import('./output');
after(() => {
  process.chdir(home);
  rmSync(folder, { recursive: true });
});

test('a picture gets an address that cannot be guessed, whatever its name is', () => {
  const addresses = saveCharts(new Map([['sales.png', Buffer.from('a')], ['../../evil.png', Buffer.from('b')]]));
  assert.match(addresses.get('sales.png')!, /^\/output\/gen-[0-9a-f-]{36}\/charts\/sales\.png$/);
  assert.match(addresses.get('../../evil.png')!, /^\/output\/gen-[0-9a-f-]{36}\/charts\/chart-2\.png$/);
  assert.equal(saveCharts(new Map()).size, 0);
});

test('a workspace comes back as it was, and only by its id', () => {
  const id = randomUUID();
  const files = new Map([['data/sales.csv', Buffer.from('a,b')], ['../outside.txt', Buffer.from('x')]]);
  saveWorkspace(id, files);
  assert.deepEqual(loadWorkspace(id), files);
  assert.equal(loadWorkspace(randomUUID()), null);
  assert.equal(loadWorkspace(`../${id}`), null);
});

test('everything of ours goes after a day, and nothing else', () => {
  mkdirSync('output/my-own-folder', { recursive: true });
  writeFileSync('output/notes.txt', 'mine');
  const count = readdirSync('output').length;
  removeOldOutput();
  assert.equal(readdirSync('output').length, count);
  removeOldOutput(Date.now() + 25 * 60 * 60 * 1000);
  assert.deepEqual(readdirSync('output').sort(), ['my-own-folder', 'notes.txt']);
});
