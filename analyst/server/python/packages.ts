/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Fetches the Python packages once, and checks each against its published checksum. */

import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(path.resolve('package.json'));
export const PYODIDE_FOLDER = path.dirname(require.resolve('pyodide/package.json'));

/** Loaded into every session. */
export const BASE_PACKAGES = ['numpy', 'pandas', 'matplotlib'];
/** Loaded when the code imports them, by the name in the import. */
const EXTRA_PACKAGES: Record<string, string> = { sklearn: 'scikit-learn', scipy: 'scipy', statsmodels: 'statsmodels' };

interface Lock {
  packages: Record<string, { depends: string[]; file_name: string; sha256: string }>;
}

const readJson = (file: string) => JSON.parse(readFileSync(path.join(PYODIDE_FOLDER, file), 'utf8'));
const { version } = readJson('package.json') as { version: string };

export const PACKAGE_FOLDER = path.resolve('.python', version);

/** The extra packages that a piece of code asks for. */
export function packagesFor(code: string): string[] {
  const imported = [...code.matchAll(/^\s*(?:from|import)\s+([a-z]+)/gm)].map(([, name]) => name);
  return [...new Set(imported.flatMap((name) => EXTRA_PACKAGES[name] ?? []))];
}

const pending = new Map<string, Promise<void>>();

/** Makes sure that these packages, and the ones they need, are on this computer. */
export async function preparePackages(names: string[]): Promise<void> {
  const { packages } = readJson('pyodide-lock.json') as Lock;
  const files = new Map<string, string>();
  const add = (name: string) => {
    const { depends, file_name, sha256 } = packages[name];
    if (files.has(file_name)) return;
    files.set(file_name, sha256);
    depends.forEach(add);
  };
  names.forEach(add);

  const missing = [...files].filter(([file]) => !existsSync(path.join(PACKAGE_FOLDER, file)));
  if (!missing.length) return;
  console.log(`[analyst] Downloading Python packages for the first time: ${names.join(', ')}`);
  await mkdir(PACKAGE_FOLDER, { recursive: true });
  await Promise.all(
    missing.map(([file, sha256]) => {
      const download = pending.get(file) ?? fetchPackage(file, sha256).finally(() => pending.delete(file));
      pending.set(file, download);
      return download;
    }),
  );
}

async function fetchPackage(file: string, sha256: string): Promise<void> {
  const response = await fetch(`https://cdn.jsdelivr.net/pyodide/v${version}/full/${file}`);
  if (!response.ok) throw new Error(`${file} could not be downloaded (${response.status}).`);
  const content = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(content).digest('hex') !== sha256) throw new Error(`${file} does not match its checksum.`);
  // Renamed at the end, so that a download that breaks off never leaves half a file under this name.
  const unfinished = path.join(PACKAGE_FOLDER, `${randomUUID()}.part`);
  await writeFile(unfinished, content);
  await rename(unfinished, path.join(PACKAGE_FOLDER, file));
}
