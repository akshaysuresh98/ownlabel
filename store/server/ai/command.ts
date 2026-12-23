/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Coding agents and other programs that answer a question on the command line. */

import type { ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import spawn from 'cross-spawn';
import type { Conversation, Message, Options } from './conversation';
import { AiProblem } from './problems';

const TIME_LIMIT = 15 * 60_000;
const INSTRUCTIONS = 'instructions.md';
const PROMPT = 'prompt.md';
const NO_TOOLS = 'no-tools.toml';

interface Agent {
  name: string;
  program: string;
  /**
   * SECURITY: these options take the agent's own tools away, so that it can only
   * answer. Nothing that a visitor wrote is ever part of a command: it goes in
   * through a file or the standard input.
   */
  args: string[];
  modelOption: string;
  /** It reads INSTRUCTIONS itself. Otherwise the instructions are the first part of the prompt. */
  hasInstructionsFile?: boolean;
  /** It reads PROMPT itself. Otherwise the prompt goes to its standard input. */
  hasPromptFile?: boolean;
  /** Settings that it only takes from the folder it runs in. */
  files?: Record<string, string>;
}

export const AGENTS: Record<string, Agent> = {
  'claude-code': {
    name: 'Claude Code',
    program: 'claude',
    args: [
      ...['-p', '--output-format', 'text', '--system-prompt-file', INSTRUCTIONS, '--tools', '', '--strict-mcp-config'],
      ...['--setting-sources', '', '--disable-slash-commands', '--no-session-persistence'],
    ],
    modelOption: '--model',
    hasInstructionsFile: true,
  },
  codex: {
    name: 'Codex',
    program: 'codex',
    args: [
      ...['exec', '--ephemeral', '--ignore-user-config', '--ignore-rules', '--skip-git-repo-check', '--color', 'never'],
      ...['--sandbox', 'read-only', '--disable', 'shell_tool', '--disable', 'unified_exec', '--no-subagents', '--web-search', 'disabled'],
    ],
    modelOption: '--model',
  },
  'gemini-cli': {
    name: 'Gemini CLI',
    program: 'gemini',
    args: ['--skip-trust', '--output-format', 'text', '--policy', NO_TOOLS, '--prompt', ''],
    modelOption: '--model',
    files: { [NO_TOOLS]: '[[rule]]\ntoolName = "*"\ndecision = "deny"\npriority = 999\n' },
  },
  'grok-build': {
    name: 'Grok Build',
    program: 'grok',
    args: [
      ...['--prompt-file', PROMPT, '--system-prompt-file', INSTRUCTIONS, '--output-format', 'plain', '--verbatim'],
      // It ignores an empty list, so this allows one harmless tool and then removes it.
      ...['--tools', 'todo_write', '--disallowed-tools', 'todo_write,search_tool,use_tool'],
      ...['--no-subagents', '--no-plan', '--no-memory', '--disable-web-search'],
    ],
    modelOption: '--model',
    hasInstructionsFile: true,
    hasPromptFile: true,
  },
};

/** Each answer starts the program again, with everything that was said so far. */
export function command(options: Options): Conversation {
  const { ai, instructions, history = [], signal, onText } = options;
  const said: Message[] = [...history];
  return {
    async send(input) {
      if (typeof input !== 'string') throw new Error('A program on the command line cannot call tools.');
      const agent = AGENTS[ai.id];
      const conversation = transcript(said, input);
      const prompt = agent?.hasInstructionsFile ? conversation : `${instructions}\n\n${conversation}`;
      const args = [...ai.command.slice(1), ...(agent?.args ?? []), ...(agent && ai.model ? [agent.modelOption, ai.model] : [])];

      const folder = await mkdtemp(path.join(tmpdir(), 'ai-'));
      try {
        for (const [name, content] of Object.entries({ ...agent?.files, [INSTRUCTIONS]: instructions, [PROMPT]: prompt })) {
          const file = path.join(folder, name);
          await mkdir(path.dirname(file), { recursive: true });
          await writeFile(file, content);
        }
        const text = await run({ name: ai.name, program: ai.command[0], args, folder, input: agent?.hasPromptFile ? '' : prompt, signal });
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

interface Run {
  name: string;
  program: string;
  args: string[];
  folder: string;
  input: string;
  signal?: AbortSignal;
}

function run({ name, program, args, folder, input, signal }: Run): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const isWindows = process.platform === 'win32';
    const child = spawn(program, args, {
      cwd: folder,
      // When this server was started from Claude Code, these make another Claude Code expect to be signed in by it.
      env: { ...process.env, CLAUDECODE: undefined, CLAUDE_CODE_ENTRYPOINT: undefined, NO_COLOR: '1' },
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      // A group of its own, so that everything the agent starts can be stopped with it.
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
    const timer = setTimeout(() => stop(new AiProblem(`${name} took longer than ${TIME_LIMIT / 60_000} minutes. Try something narrower.`)), TIME_LIMIT);

    child.stdout!.setEncoding('utf8').on('data', (text: string) => (output += text));
    child.stderr!.setEncoding('utf8').on('data', (text: string) => (errors = (errors + text).slice(-4000)));
    child.on('error', (error) => {
      problem ??= new AiProblem(`${name} could not be started: ${error.message}`);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      const text = stripVTControlCharacters(output).trim();
      if (problem) return reject(problem);
      if (code === 0 && text) return resolve(text);
      const reason = lastLines(stripVTControlCharacters(errors)) || lastLines(text);
      console.error(`[ai] ${name} ended with code ${code}: ${errors.trim() || text}`);
      reject(new AiProblem(`${name} did not answer${reason ? `: ${reason}` : '.'} If the server is yours, try "${program}" in a terminal first.`));
    });
    // It may end before it has read everything, which its exit code then explains.
    child.stdin!.on('error', () => {}).end(input);
  });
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

/** Splits a command into its parts. Quotes keep words together. */
export function splitCommand(text: string): string[] {
  return [...text.matchAll(/"([^"]*)"|'([^']*)'|\S+/g)].map(([part, double, single]) => double ?? single ?? part);
}

export function isInstalled(program: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const endings = process.platform === 'win32' ? ['', ...(env.PATHEXT ?? '.EXE;.CMD;.BAT').split(';')] : [''];
  const folders = /[\\/]/.test(program) ? [''] : (env.PATH ?? env.Path ?? '').split(path.delimiter);
  return folders.some((folder) => endings.some((ending) => existsSync(path.join(folder, program + ending))));
}
