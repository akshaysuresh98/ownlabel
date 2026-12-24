/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Claude Code on this computer, with the account that it is signed in to. */

import type { ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import spawn from 'cross-spawn';
import type { Conversation, Message, Options } from './conversation';
import { AiProblem } from './problems';

export const PROGRAM = 'claude';
const TIME_LIMIT = 15 * 60_000;
const INSTRUCTIONS = 'instructions.md';

/**
 * SECURITY: these options take Claude Code's own tools away, so that it can only
 * answer. Nothing that a visitor wrote is ever part of the command: it goes in
 * through the standard input.
 */
const OPTIONS = [
  ...['-p', '--output-format', 'text', '--system-prompt-file', INSTRUCTIONS, '--tools', '', '--strict-mcp-config'],
  ...['--setting-sources', '', '--disable-slash-commands', '--no-session-persistence'],
];

/** Each answer starts Claude Code again, with everything that was said so far. */
export function claudeCode(options: Options): Conversation {
  const { ai, instructions, history = [], signal, onText } = options;
  const said: Message[] = [...history];
  return {
    async send(input) {
      if (typeof input !== 'string') throw new Error('Claude Code has no tools here.');
      const folder = await mkdtemp(path.join(tmpdir(), 'claude-'));
      try {
        await writeFile(path.join(folder, INSTRUCTIONS), instructions);
        const text = await run([...OPTIONS, ...(ai.model ? ['--model', ai.model] : [])], folder, transcript(said, input), signal);
        onText?.(text);
        said.push({ role: 'user', text: input }, { role: 'assistant', text });
        return { text, calls: [] };
      } finally {
        await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
      }
    },
  };
}

function transcript(said: Message[], latest: string): string {
  if (!said.length) return latest;
  const turns = [...said, { role: 'user' as const, text: latest }];
  return [
    'This is the conversation so far. Write only your next answer.',
    ...turns.map(({ role, text }) => `<message from="${role === 'user' ? 'user' : 'you'}">\n${text}\n</message>`),
  ].join('\n\n');
}

function run(options: string[], folder: string, input: string, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const isWindows = process.platform === 'win32';
    const child = spawn(PROGRAM, options, {
      cwd: folder,
      env: environment(),
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      // A group of its own, so that everything it starts can be stopped with it.
      detached: !isWindows,
    });
    let output = '';
    let errors = '';
    let problem: unknown;
    const stop = (reason: unknown) => {
      problem ??= reason;
      stopAll(child, isWindows);
    };
    const onAbort = () => stop(signal!.reason);
    signal?.addEventListener('abort', onAbort);
    const timer = setTimeout(() => stop(new AiProblem(`Claude Code took longer than ${TIME_LIMIT / 60_000} minutes. Try something narrower.`)), TIME_LIMIT);

    child.stdout!.setEncoding('utf8').on('data', (text: string) => (output += text));
    child.stderr!.setEncoding('utf8').on('data', (text: string) => (errors = (errors + text).slice(-4000)));
    child.on('error', (error) => {
      problem ??= new AiProblem(`Claude Code could not be started: ${error.message}`);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      const text = output.trim();
      if (problem) return reject(problem);
      if (code === 0 && text) return resolve(text);
      const reason = (lastLines(errors) || lastLines(text)).replace(/\.$/, '');
      const advice = process.env.ANTHROPIC_API_KEY ? 'sign in to Claude Code, or use your key with AI_PROVIDER=claude' : `try "${PROGRAM}" in a terminal first`;
      console.error(`[ai] Claude Code ended with code ${code}: ${errors.trim() || text}`);
      reject(new AiProblem(`Claude Code did not answer${reason && `: ${reason}`}. If the server is yours, ${advice}.`));
    });
    // It may end before it has read everything, which its exit code then explains.
    child.stdin!.on('error', () => {}).end(input);
  });
}

/**
 * With a key, Claude Code would leave the account that it is signed in to, and each answer would
 * cost extra. The other two are there when Claude Code started this server, and would make the
 * next one expect to be signed in by it.
 */
function environment(): NodeJS.ProcessEnv {
  const { ANTHROPIC_API_KEY, CLAUDECODE, CLAUDE_CODE_ENTRYPOINT, ...rest } = process.env;
  return { ...rest, NO_COLOR: '1' };
}

function stopAll(child: ChildProcess, isWindows: boolean): void {
  if (!child.pid || child.exitCode !== null) return;
  if (isWindows) {
    spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true }).on('error', () => child.kill());
    return;
  }
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    // Everything in the group has ended already.
  }
}

const lastLines = (text: string) => text.trim().split('\n').slice(-3).join(' ').slice(-300);

export function isInstalled(env: NodeJS.ProcessEnv): boolean {
  const endings = process.platform === 'win32' ? (env.PATHEXT ?? '.EXE;.CMD;.BAT').split(';') : [''];
  const folders = (env.PATH ?? env.Path ?? '').split(path.delimiter).filter(Boolean);
  return folders.some((folder) => endings.some((ending) => existsSync(path.join(folder, PROGRAM + ending))));
}
