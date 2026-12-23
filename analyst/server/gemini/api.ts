/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

/** Client for the Gemini Interactions API, which runs an agent in a sandbox of its own. */

import { settings } from '../env';
import { Problem } from '../problems';

const AGENT = 'antigravity-preview-09-2026';
/** Tried in order: the next one is used when a model is not available. */
const MODELS = settings.ai.model ? [settings.ai.model] : ['gemini-4-neon', 'gemini-3.8-flash'];

/** A file to put into the sandbox before the agent starts. */
export interface SandboxFile {
  type: 'inline';
  content: string;
  target: string;
}

export type AgentEvent =
  | { type: 'thinking' | 'text'; text: string }
  | { type: 'tool_call'; name: string; arguments: unknown }
  | { type: 'tool_result'; name?: string; result: string }
  | { type: 'interaction'; interaction: Json }
  | { type: 'complete'; interaction: Json }
  | { type: 'error'; message: string }
  | { type: 'done' };

type Json = Record<string, any>;

const headers = () => ({
  'x-goog-api-key': settings.ai.key,
  'Api-Revision': '2026-05-20',
  'x-goog-api-client': 'analyst/1.0.0',
});

/** A connection that was kept open may have been closed at the other end, so a request that fails gets a second try. */
async function request(path: string, init: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(`${settings.geminiUrl}/${path}`, { ...init, redirect: 'error' });
    } catch (error) {
      if (init.signal?.aborted) throw error;
      if (attempt === 1) continue;
      console.error('[analyst] Gemini could not be reached:', error);
      throw new Problem('Gemini could not be reached. Try again in a minute.', 502);
    }
  }
}

interface InteractionOptions {
  prompt: string;
  /** Continues in a sandbox that already exists. */
  environmentId?: string;
  files?: SandboxFile[];
  /** This server's own domain, when the sandbox has to download files through it. */
  serverDomain?: string;
  signal?: AbortSignal;
}

export async function startInteraction(options: InteractionOptions): Promise<Response> {
  const { prompt, environmentId, files = [], serverDomain, signal } = options;

  // SECURITY: the sandbox runs code that the model writes and the visitor influences.
  // Any credential it can reach has leaked, so never add one here: no bearer token for
  // Cloud Storage and no Gemini key. Files are fetched by agent/download_gcs.py instead.
  const allowlist = ['storage.googleapis.com', 'pypi.org', 'files.pythonhosted.org', serverDomain]
    .filter((domain) => domain !== undefined)
    .map((domain) => ({ domain }));

  const environment = environmentId
    ? { env_id: environmentId }
    : { type: 'remote', sources: files, network: { allowlist } };

  for (const [i, model] of MODELS.entries()) {
    const response = await request('interactions', {
      method: 'POST',
      headers: { ...headers(), 'Content-Type': 'application/json', 'x-server-timeout': '600' },
      body: JSON.stringify({
        agent: AGENT,
        agent_config: { type: 'antigravity', model },
        input: [{ type: 'text', text: prompt }],
        stream: true,
        environment,
      }),
      signal,
    });
    if (response.ok || i === MODELS.length - 1) return response;

    const problem = await response.clone().text().catch(() => '');
    // Another model would not find it either.
    if (environmentId && problem.toLowerCase().includes('environment not found')) return response;
    console.warn(`[analyst] ${model} answered ${response.status}, trying the next model. ${problem.slice(0, 200)}`);
    await response.body?.cancel().catch(() => {});
  }
  throw new Error('No model is configured.');
}

/** Looks an interaction up again, for when the stream ended before it named its sandbox. */
export async function fetchInteraction(id: string, signal?: AbortSignal): Promise<Json | null> {
  const path = id.startsWith('interactions/') ? id : `interactions/${id}`;
  const response = await request(path, { headers: headers(), signal });
  return response.ok ? ((await response.json()) as Json) : null;
}

/** Downloads the sandbox as a tar archive. It can take a few seconds to be ready. */
export async function fetchSandbox(environmentId: string, signal?: AbortSignal): Promise<Response> {
  const path = `files/environment-${encodeURIComponent(environmentId)}:download?alt=media`;
  for (let attempt = 1; ; attempt++) {
    const response = await request(path, { headers: { 'x-goog-api-key': settings.ai.key }, signal });
    const isNotReady = [404, 409, 425].includes(response.status);
    if (!isNotReady || attempt === 5) return response;
    await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
  }
}

export function environmentIdOf(interaction: Json | undefined): string | undefined {
  const environment = interaction?.environment;
  const id = [
    environment?.env_id,
    environment?.environment_id,
    environment?.id,
    environment?.name,
    interaction?.environment_id,
    interaction?.env_id,
  ].find((value) => typeof value === 'string' && value.trim());
  return id?.replace(/^environments?\//, '').replace(/^environment-/, '');
}

export function interactionIdOf(interaction: Json | undefined): string | undefined {
  const id = interaction?.name || interaction?.id || interaction?.interaction_id;
  return typeof id === 'string' && id.trim() ? id.trim() : undefined;
}

/** Everything the agent said, taken from a finished interaction. */
export function textOf(interaction: Json | undefined): string {
  if (!Array.isArray(interaction?.steps)) return '';
  return interaction.steps
    .filter((step) => !['thinking', 'thought', 'reasoning'].includes(step?.type) && Array.isArray(step?.content))
    .map((step) => step.content.map((part: Json | string) => (typeof part === 'string' ? part : part?.type === 'thought' ? '' : (part?.text ?? ''))).join(''))
    .filter(Boolean)
    .join('\n\n');
}

/** Turns the API's event stream into the events that the page understands. */
export async function* readInteraction(response: Response): AsyncGenerator<AgentEvent> {
  if (!response.body) {
    yield { type: 'error', message: 'Gemini sent an empty answer.' };
    return;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split('\n');
      // Some proxies close the stream without a final line break, so the last line counts too.
      buffer = done ? '' : lines.pop()!;
      for (const line of lines) {
        const event = parseLine(line);
        if (!event) continue;
        yield event;
        if (event.type === 'done') return;
      }
      if (done) return;
    }
  } finally {
    reader.releaseLock();
  }
}

function parseLine(line: string): AgentEvent | null {
  const text = line.trim();
  if (!text.startsWith('data:')) return null;
  const data = text.slice(5).trimStart();
  if (data === '[DONE]') return { type: 'done' };
  try {
    return parseEvent(JSON.parse(data));
  } catch {
    return null;
  }
}

export function parseEvent(event: Json): AgentEvent | null {
  switch (event.event_type) {
    case 'interaction.created':
      return { type: 'interaction', interaction: event.interaction ?? event.data?.interaction ?? event };
    case 'interaction.completed':
      return { type: 'complete', interaction: event.interaction ?? {} };
    case 'step.delta':
      return event.delta ? parseDelta(event.delta) : null;
    default:
      return null;
  }
}

function parseDelta(delta: Json): AgentEvent | null {
  const result = delta.result !== undefined ? delta.result : delta.response;
  if (result !== undefined && result !== null) {
    return {
      type: 'tool_result',
      name: delta.name,
      result: typeof result === 'object' ? JSON.stringify(result) : String(result),
    };
  }

  const name = delta.name || delta.call?.name || (delta.type === 'code_execution_call' ? delta.type : undefined);
  const args = parseArguments(delta.arguments || delta.call?.arguments);
  if (name || args) return { type: 'tool_call', name: name || 'code_execution_call', arguments: args ?? {} };

  let isThinking = ['thought_summary', 'thinking', 'thought', 'thought_delta'].includes(delta.type);
  let text = '';
  if (typeof delta.text === 'string') {
    text = delta.text;
  } else if (typeof delta.thought === 'string') {
    text = delta.thought;
    isThinking = true;
  } else if (typeof delta.summary === 'string' && isThinking) {
    text = delta.summary;
  }

  const parts = Array.isArray(delta.content) ? delta.content : [delta.content];
  const read = parts.map(readPart).filter((part) => part !== null);
  if (read.some((part) => part.isThinking)) isThinking = true;
  const content = read.map((part) => part.text).join('');
  if (Array.isArray(delta.content)) text += content;
  else if (read.length) text = content;

  return text ? { type: isThinking ? 'thinking' : 'text', text } : null;
}

/** The API sometimes sends the arguments of a call as a string of JSON. */
function parseArguments(args: unknown): unknown {
  if (typeof args !== 'string') return args;
  try {
    return JSON.parse(args);
  } catch {
    return args;
  }
}

function readPart(part: unknown): { text: string; isThinking: boolean } | null {
  if (typeof part === 'string') return { text: part, isThinking: false };
  if (!part || typeof part !== 'object') return null;
  const { type, text, thought } = part as Json;
  if (typeof text === 'string') return { text, isThinking: type === 'thought' };
  if (typeof thought === 'string') return { text: thought, isThinking: true };
  return null;
}
