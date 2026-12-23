/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Which AI does the work, read from the environment. .env.example explains the settings.
 *
 * The files in this folder are the same in store/ and analyst/, so that each app
 * works without the other. Change them in both places.
 */

import { AGENTS, isInstalled, splitCommand } from './command';

export interface Ai {
  id: string;
  /** What to call it on the page. */
  name: string;
  /** How to talk to it. Each app has its own code for Gemini. */
  kind: 'gemini' | 'claude' | 'responses' | 'compatible' | 'command' | 'none';
  /** Empty when the service or the agent should use its own default. */
  model: string;
  key: string;
  /** The variable that the key came from, for error messages. */
  keyName: string;
  /** Only set when it is not the service's usual address. */
  url?: string;
  /** For coding agents: the program and its arguments. */
  command: string[];
  /** What has to be done before it works. Null when it is ready. */
  problem: string | null;
}

interface Service {
  name: string;
  kind: Ai['kind'];
  keyName: string;
  model: string;
  url?: string;
}

const SERVICES: Record<string, Service> = {
  gemini: { name: 'Gemini', kind: 'gemini', keyName: 'GEMINI_API_KEY', model: '' },
  claude: { name: 'Claude', kind: 'claude', keyName: 'ANTHROPIC_API_KEY', model: 'claude-opus-5-6' },
  openai: { name: 'OpenAI', kind: 'responses', keyName: 'OPENAI_API_KEY', model: 'gpt-6.2-sol' },
  grok: { name: 'Grok', kind: 'responses', keyName: 'XAI_API_KEY', model: 'grok-4.7', url: 'https://api.grok.com/v1' },
  compatible: { name: 'the AI service', kind: 'compatible', keyName: 'AI_API_KEY', model: '' },
};

const OTHER_NAMES: Record<string, string> = { google: 'gemini', anthropic: 'claude', chatgpt: 'openai', xai: 'grok' };

const NO_AI =
  'Add a key to .env.local, such as GEMINI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY or XAI_API_KEY, and restart the server.';

export function chooseAi(env: NodeJS.ProcessEnv = process.env): Ai {
  const value = (name: string) => env[name]?.trim() ?? '';
  const asked = value('AI_PROVIDER').toLowerCase();
  const id = OTHER_NAMES[asked] || asked || firstWithKey(value);
  const none: Ai = { id, name: 'AI', kind: 'none', model: '', key: '', keyName: '', command: [], problem: NO_AI };
  if (!id) return none;

  if (id === 'command' || id in AGENTS) {
    const agent = AGENTS[id];
    const command = agent ? [agent.program] : splitCommand(value('AI_COMMAND'));
    const problem = !command.length
      ? 'AI_PROVIDER=command also needs AI_COMMAND, such as "ollama run llama4".'
      : isInstalled(command[0], env)
        ? null
        : `The command "${command[0]}" was not found on this computer. Install it, or choose another AI_PROVIDER.`;
    return { ...none, id, name: agent?.name ?? nameOfProgram(command[0] ?? ''), kind: 'command', model: value('AI_MODEL'), command, problem };
  }

  const service = SERVICES[id];
  if (!service) {
    const known = [...Object.keys(SERVICES), ...Object.keys(AGENTS), 'command'].join(', ');
    return { ...none, problem: `AI_PROVIDER is "${id}", which is not one of: ${known}.` };
  }
  const { name, kind, keyName } = service;
  const key = value(keyName);
  const model = value('AI_MODEL') || service.model;
  const url = value('AI_BASE_URL').replace(/\/+$/, '') || service.url;
  let problem: string | null = null;
  if (kind === 'compatible') {
    if (!url || !model) problem = 'AI_PROVIDER=compatible needs both AI_BASE_URL and AI_MODEL.';
  } else if (!key && kind !== 'claude') {
    // Claude can also use a sign-in made with `ant auth login`, so a missing key says nothing there.
    problem = `${keyName} is empty. Add it to .env.local and restart the server.`;
  }
  return { ...none, id, name: kind === 'compatible' && url ? nameOfHost(url) : name, kind, model, key, keyName, url, problem };
}

/** GEMINI_API_KEY comes first because these apps used nothing else at the start. */
function firstWithKey(value: (name: string) => string): string {
  const service = ['gemini', 'claude', 'openai', 'grok'].find((id) => value(SERVICES[id].keyName));
  return service ?? (value('AI_BASE_URL') ? 'compatible' : value('AI_COMMAND') ? 'command' : '');
}

function nameOfHost(url: string): string {
  try {
    const { hostname } = new URL(url);
    return /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(hostname) ? 'the model on this server' : hostname.replace(/^(api|www)\./, '');
  } catch {
    return url;
  }
}

const nameOfProgram = (program: string) => program.split(/[\\/]/).at(-1)!.replace(/\.(exe|cmd|bat)$/i, '');
