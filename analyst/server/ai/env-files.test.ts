/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadEnvFiles } from './env-files';

async function load(files: Record<string, string | Buffer>, env: NodeJS.ProcessEnv = {}) {
  const folder = await mkdtemp(path.join(tmpdir(), 'env-'));
  try {
    for (const [name, content] of Object.entries(files)) await writeFile(path.join(folder, name), content);
    loadEnvFiles(folder, env);
    return env;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

test('a value that is set already wins, then .env.local, then .env', async () => {
  const env = await load({ '.env.local': 'A=local\nB=local', '.env': 'A=file\nB=file\nC=file' }, { A: 'set' });
  assert.deepEqual(env, { A: 'set', B: 'local', C: 'file' });
  assert.deepEqual(await load({}), {});
});

test('files that PowerShell wrote work too', async () => {
  const line = '\uFEFFAI_PROVIDER=claude-code\r\n';
  for (const encoding of ['utf8', 'utf16le'] as const) {
    assert.deepEqual(await load({ '.env.local': Buffer.from(line, encoding) }), { AI_PROVIDER: 'claude-code' }, encoding);
  }
});
