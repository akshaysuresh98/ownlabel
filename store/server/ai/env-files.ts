/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

/** Values that are set already win, then .env.local, then .env. */
export function loadEnvFiles(folder = '.', env: NodeJS.ProcessEnv = process.env): void {
  for (const name of ['.env.local', '.env']) {
    const file = path.join(folder, name);
    if (!existsSync(file)) continue;
    for (const [key, value] of Object.entries(parseEnv(readText(file)))) env[key] ??= value;
  }
}

/** Windows PowerShell writes UTF-16, or puts a mark in front of the text. The decoder takes that mark away. */
function readText(file: string): string {
  const bytes = readFileSync(file);
  const isUtf16 = bytes[0] === 0xff && bytes[1] === 0xfe;
  return new TextDecoder(isUtf16 ? 'utf-16le' : 'utf-8').decode(bytes);
}
