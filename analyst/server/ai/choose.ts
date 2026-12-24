/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * How this server reaches Claude, read from the environment. .env.example explains the settings.
 *
 * The files in this folder are the same in store/ and analyst/, so that each app
 * works without the other. Change them in both places.
 */

import { PROGRAM, isInstalled } from './claude-code';

export interface Ai {
  /** Claude's API, or Claude Code on this computer. */
  kind: 'claude' | 'claude-code' | 'none';
  /** What to call it on the page. */
  name: string;
  /** Empty when Claude Code should use its own default. */
  model: string;
  /** What has to be done before it works. Null when it is ready. */
  problem: string | null;
}

export function chooseAi(env: NodeJS.ProcessEnv = process.env): Ai {
  const value = (name: string) => env[name]?.trim() ?? '';
  const provider = value('AI_PROVIDER').toLowerCase() || (value('ANTHROPIC_API_KEY') && 'claude');
  const model = value('AI_MODEL');
  switch (provider) {
    case 'claude':
      // A missing key says nothing here, because a sign-in made with `ant auth login` can take its place.
      return { kind: 'claude', name: 'Claude', model: model || 'claude-opus-5-6', problem: null };
    case 'claude-code': {
      const problem = `The command "${PROGRAM}" was not found on this computer. Install Claude Code for the command line, or use ANTHROPIC_API_KEY.`;
      return { kind: 'claude-code', name: 'Claude Code', model, problem: isInstalled(env) ? null : problem };
    }
    default: {
      const problem = provider
        ? `AI_PROVIDER is "${provider}", but it has to be claude-code or claude.`
        : 'Ask Claude Code to connect itself, or add ANTHROPIC_API_KEY to .env.local, and restart the server.';
      return { kind: 'none', name: 'Claude', model: '', problem };
    }
  }
}
