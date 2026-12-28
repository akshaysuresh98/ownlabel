/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type ChildProcess, fork } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { BASE_PACKAGES, PACKAGE_FOLDER, PYODIDE_FOLDER, packagesFor, preparePackages } from './packages';

const WORKER = path.resolve('server/python/worker.mjs');
const WORKSPACE = '/home/agent/workspace';
/** How long one piece of code may run. */
const TIME_LIMIT = 90_000;
/** Loading Python and pandas takes a few seconds, and longer on a busy or slow computer. */
const START_LIMIT = 120_000;
/** What its whole process may use. Python alone gets a MemoryError earlier, which worker.mjs sees to. */
const MEMORY_LIMIT = 3 * 1024 ** 3;

export interface PythonResult {
  output: string;
  isError: boolean;
}

interface Answer extends PythonResult {
  changed: [name: string, content: Uint8Array][];
  removed: string[];
}

/** Why this computer cannot run Python safely, or null when it can. */
export const pythonProblem = process.allowedNodeEnvironmentFlags.has('--allow-net')
  ? null
  : `Node ${process.versions.node} cannot keep the analysis away from the network. Install Node 26 or newer.`;

/**
 * Python for one analysis. Variables stay between calls, and so do the files in
 * the workspace. The files are also kept here, so nothing is lost when Python
 * has to be started again.
 */
export class PythonSession {
  private worker: ChildProcess | null = null;
  private isClosed = false;

  /**
   * @param files In the workspace, by their path in it.
   * @param system Outside the workspace, by their full path.
   * @param setup Code that runs each time Python starts.
   */
  constructor(
    readonly files: Map<string, Buffer>,
    private readonly system: Map<string, Buffer>,
    private readonly setup: string,
  ) {}

  /** Starts Python and returns what the setup code printed. */
  async start(): Promise<string> {
    await preparePackages(BASE_PACKAGES);
    if (this.isClosed) throw new Error('This Python session was closed.');
    this.worker = fork(WORKER, [PYODIDE_FOLDER, PACKAGE_FOLDER + path.sep], {
      // SECURITY: without these flags the code could read the server's files and keys.
      execArgv: [
        '--permission',
        `--allow-fs-read=${path.join(PYODIDE_FOLDER, '*')}`,
        `--allow-fs-read=${path.join(PACKAGE_FOLDER, '*')}`,
        `--allow-fs-read=${WORKER}`,
        '--disallow-code-generation-from-strings',
        '--no-warnings',
      ],
      env: {},
      serialization: 'advanced',
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
    });
    const { output, isError } = await this.ask(
      {
        files: [...this.system, ...[...this.files].map(([name, content]) => [`${WORKSPACE}/${name}`, content])],
        code: this.setup,
        packages: BASE_PACKAGES,
      },
      START_LIMIT,
    );
    if (isError) throw new Error(`Python did not start: ${output}`);
    return output;
  }

  /** Runs code like a cell in a notebook. */
  async run(code: string, limit = TIME_LIMIT, memory = MEMORY_LIMIT): Promise<PythonResult> {
    if (!this.worker) await this.start();
    const packages = packagesFor(code);
    await preparePackages(packages);
    try {
      return await this.ask({ code, packages }, limit, memory);
    } catch (error) {
      if (!(error instanceof Stopped)) throw error;
      return { output: `${error.message} Your variables are gone, but the files are still there.`, isError: true };
    }
  }

  close(): void {
    this.isClosed = true;
    this.worker?.kill('SIGKILL');
    this.worker = null;
  }

  private ask(message: object, limit: number, memory = MEMORY_LIMIT): Promise<PythonResult> {
    const worker = this.worker!;
    return new Promise((resolve, reject) => {
      let errors = '';
      const onErrors = (chunk: Buffer) => {
        errors = (errors + chunk).slice(-2000);
      };
      const stop = (reason: Error) => {
        finish();
        worker.kill('SIGKILL');
        if (this.worker === worker) this.worker = null;
        reject(reason);
      };
      const timer = setTimeout(() => stop(new Stopped(`This took longer than ${limit / 1000} seconds, so it was stopped.`)), limit);
      // SECURITY: the process is too busy with the code to watch itself, so it is watched from here.
      const watch = setInterval(() => {
        if (memoryOf(worker.pid!) > memory) stop(new Stopped('This used too much memory, so it was stopped.'));
      }, 200);
      const onExit = () => {
        if (errors) console.error(`[analyst] Python stopped: ${errors}`);
        stop(this.isClosed ? new Error('This Python session was closed.') : new Stopped('Python crashed while it ran this.'));
      };
      const onAnswer = (answer: Answer) => {
        finish();
        for (const [name, content] of answer.changed) this.files.set(name, Buffer.from(content));
        for (const name of answer.removed) this.files.delete(name);
        resolve({ output: answer.output, isError: answer.isError });
      };
      const finish = () => {
        clearTimeout(timer);
        clearInterval(watch);
        worker.off('exit', onExit).off('error', stop).off('message', onAnswer);
        worker.stderr?.off('data', onErrors);
      };
      worker.on('exit', onExit).on('error', stop).on('message', onAnswer);
      worker.stderr?.on('data', onErrors);
      worker.send(message);
    });
  }
}

/** The code was ended, but the session can go on. */
class Stopped extends Error {}

/** How many bytes of memory a process uses. Only Linux says so in a file, and that is what servers run. */
function memoryOf(pid: number): number {
  if (process.platform !== 'linux') return 0;
  try {
    return Number(/^VmRSS:\s+(\d+) kB$/m.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0) * 1024;
  } catch {
    return 0; // It has ended.
  }
}
