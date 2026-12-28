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
/** What all files together may take up on the way back. Larger ones stay in the session. */
const MAX_FILES = 100 * 1024 * 1024;
/** When Python wants more memory than this, it gets a MemoryError and can go on. */
const MAX_MEMORY = 2 * 1024 ** 3;

const [pyodideFolder, packageFolder] = process.argv.slice(2);

// Without this, Python could grow to 4 GB. Pyodide takes an error here as "no more memory".
const { grow } = WebAssembly.Memory.prototype;
WebAssembly.Memory.prototype.grow = function (pages) {
  if (this.buffer.byteLength + pages * 65_536 > MAX_MEMORY) throw new RangeError('This is all the memory that Python gets.');
  return grow.call(this, pages);
};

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
/** Keeps what fits. Python goes on as if the rest had been printed too. */
const show = (text) => {
  output += text.slice(0, MAX_OUTPUT - output.length);
};
const printer = () => {
  const decoder = new TextDecoder();
  return {
    write(bytes) {
      show(decoder.decode(bytes, { stream: true }));
      return bytes.length;
    },
  };
};
python.setStdout(printer());
python.setStderr(printer());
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
  // The small ones first, so that the report always gets through.
  let total = 0;
  const changed = [...now]
    .sort(([, a], [, b]) => a.size - b.size)
    .filter(([file, { mark, size }]) => (total += size) <= MAX_FILES && known.get(file)?.mark !== mark);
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
    // Python cannot go on after this. session.ts notices that the process has ended, and starts a new one.
    if (error?.pyodide_fatal_error) process.exit(1);
    isError = true;
    // The error is worth more than the end of a long output.
    const problem = readError(error).slice(0, 20_000);
    output = `${output.slice(0, MAX_OUTPUT - problem.length)}${output && !output.endsWith('\n') ? '\n' : ''}${problem}\n`;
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
