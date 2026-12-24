/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Runs Claude's Python code in a process of its own.
 *
 * SECURITY: the code comes from a model and the visitor influences it, so this
 * process can reach nothing. session.ts starts it without any environment
 * variables and with Node's permission flags, which take away the network, other
 * programs, and every file except the packages. Python runs in WebAssembly on top
 * of that, with files that only exist in memory and no way to call JavaScript.
 */

import { constants } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const HOME = '/home/agent';
const WORKSPACE = `${HOME}/workspace`;
/** More than this is never shown, so it is not kept. */
const MAX_OUTPUT = 200_000;
/** Larger files stay in the session and are not sent back. */
const MAX_FILE = 100 * 1024 * 1024;

const [pyodideFolder, packageFolder] = process.argv.slice(2);

// Pyodide looks these numbers up through an old call that the permission flags block.
process.binding = () => ({ fs: constants });
const { loadPyodide } = await import(pathToFileURL(path.join(pyodideFolder, 'pyodide.mjs')).href);

const python = await loadPyodide({
  jsglobals: Object.create(null),
  packageCacheDir: packageFolder,
  packageBaseUrl: packageFolder,
  env: { HOME, MPLBACKEND: 'agg' },
  stdout: () => {},
});
const { FS } = python;

let output = '';
const print = {
  batched: (text) => {
    if (output.length < MAX_OUTPUT) output += `${text}\n`;
  },
};
python.setStdout(print);
python.setStderr(print);
python.setStdin({ error: true });

FS.mkdirTree(WORKSPACE);
FS.chdir(WORKSPACE);

/** Runs code like a notebook does: the value of the last line is shown, the way Python writes it. */
const evaluate = python.runPython(`
from pyodide.code import eval_code_async

async def evaluate(code, names):
    value = await eval_code_async(code, names)
    if value is not None:
        print(repr(value))

evaluate
`, { globals: python.toPy({}), filename: 'worker.mjs' });

/** When each file last changed, so that only new and changed files are sent back. */
let known = new Map();

function readFiles(folder, found = new Map()) {
  for (const name of FS.readdir(folder)) {
    if (name === '.' || name === '..') continue;
    const file = `${folder}/${name}`;
    const { mode, mtime, size } = FS.lstat(file);
    if (FS.isDir(mode)) readFiles(file, found);
    else if (FS.isFile(mode)) found.set(file, { mark: `${Number(mtime)} ${size}`, size });
  }
  return found;
}

function takeChanges() {
  const now = readFiles(WORKSPACE);
  const nameOf = (file) => file.slice(WORKSPACE.length + 1);
  const changed = [...now].filter(([file, { mark, size }]) => size <= MAX_FILE && known.get(file)?.mark !== mark);
  const removed = [...known.keys()].filter((file) => !now.has(file));
  known = now;
  return {
    changed: changed.map(([file]) => [nameOf(file), FS.readFile(file)]),
    removed: removed.map(nameOf),
  };
}

/** Leaves out the steps inside Pyodide, which say nothing about Claude's own code. */
function readError(error) {
  const text = String(error?.message ?? error).trimEnd();
  const own = text.indexOf('  File "<exec>"');
  return own > 0 ? `Traceback (most recent call last):\n${text.slice(own)}` : text;
}

async function run(code, packages) {
  output = '';
  let isError = false;
  try {
    if (packages.length) await python.loadPackage(packages, { messageCallback: () => {} });
    await evaluate(code, python.globals);
  } catch (error) {
    isError = true;
    print.batched(readError(error));
  }
  return { output, isError, ...takeChanges() };
}

process.on('message', async ({ files = [], code, packages }) => {
  for (const [name, content] of files) {
    FS.mkdirTree(path.posix.dirname(name));
    FS.writeFile(name, content);
  }
  if (files.length) known = readFiles(WORKSPACE);
  process.send(await run(code, packages));
});
