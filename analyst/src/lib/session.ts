/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Everything about the questions that were asked, and how it changes. Nothing here touches the page. */

import type { ColumnType } from '../../lib/csv';
import type { PageEvent } from '../../lib/events';
import type { AnalysisReport } from '../../lib/report';
import { readCall, stageOf } from './steps';

export interface Step {
  kind: 'note' | 'thinking' | 'text' | 'tool';
  /** Seconds since the question was asked. */
  at: number;
  /** The words, or the code that was run. */
  text: string;
  /** What a tool gave back. Missing while it is still running. */
  output?: string;
  /** The file that the code goes into, or that is read. */
  file?: string;
}

export interface Turn {
  id: string;
  question: string;
  status: 'running' | 'done' | 'failed' | 'stopped';
  startedAt: number;
  /** In seconds, once it has ended. */
  took?: number;
  stage: string;
  steps: Step[];
  report: AnalysisReport | null;
  error: string | null;
}

export interface Session {
  datasetName: string;
  /** For suggestions that use the real names. */
  columns: { name: string; type: ColumnType }[];
  /** Where the data is. Follow-up questions go back to it. */
  environmentId: string | null;
  turns: Turn[];
  /** The question that the page shows. */
  shownId: string;
}

export type Action =
  | { type: 'start'; id: string; question: string; datasetName: string; columns: Session['columns']; now: number }
  /** `replaces` is an earlier try of the same question. */
  | { type: 'follow-up'; id: string; question: string; replaces?: string; now: number }
  | { type: 'event'; id: string; event: PageEvent; now: number }
  | { type: 'end'; id: string; status: 'done' | 'failed' | 'stopped'; error?: string; now: number }
  | { type: 'show'; id: string }
  | { type: 'close' };

const MAX_OUTPUT = 3000;

export function reduceSession(session: Session | null, action: Action): Session | null {
  if (action.type === 'start') {
    const { datasetName, columns } = action;
    return { datasetName, columns, environmentId: null, turns: [newTurn(action)], shownId: action.id };
  }
  if (action.type === 'close' || !session) return null;
  if (action.type === 'follow-up') {
    return { ...session, turns: [...session.turns.filter((turn) => turn.id !== action.replaces), newTurn(action)], shownId: action.id };
  }
  if (action.type === 'show') return { ...session, shownId: action.id };

  const turns = session.turns.map((turn) => {
    if (turn.id !== action.id) return turn;
    const at = Math.max(0, Math.round((action.now - turn.startedAt) / 1000));
    if (action.type === 'event') return applyEvent(turn, action.event, at);
    return { ...turn, status: action.status, error: action.error ?? null, took: at };
  });
  const environmentId = action.type === 'event' && action.event.type === 'session' ? action.event.environmentId : session.environmentId;
  return { ...session, turns, environmentId };
}

const newTurn = ({ id, question, now }: { id: string; question: string; now: number }): Turn => ({
  id,
  question,
  status: 'running',
  startedAt: now,
  stage: 'Getting ready',
  steps: [],
  report: null,
  error: null,
});

export function applyEvent(turn: Turn, event: PageEvent, at: number): Turn {
  const { steps } = turn;
  const last = steps.at(-1);
  switch (event.type) {
    case 'info':
      return event.message ? { ...turn, stage: event.message, steps: [...steps, { kind: 'note', at, text: event.message }] } : turn;

    case 'thinking':
    case 'text': {
      if (!event.text) return turn;
      if (last?.kind !== event.type) return { ...turn, steps: [...steps, { kind: event.type, at, text: event.text }] };
      // Some services send the next few words, and some send everything so far.
      if (event.text === last.text) return turn;
      const text = event.text.startsWith(last.text) ? event.text : last.text + event.text;
      return { ...turn, steps: [...steps.slice(0, -1), { ...last, text }] };
    }

    case 'tool_call': {
      const { code, file } = readCall(event.arguments);
      return { ...turn, stage: stageOf(code) ?? turn.stage, steps: [...steps, { kind: 'tool', at, text: code, file }] };
    }

    case 'tool_result': {
      const output = event.result.length > MAX_OUTPUT ? `${event.result.slice(0, MAX_OUTPUT)}…` : event.result;
      const waiting = steps.findIndex((step) => step.kind === 'tool' && step.output === undefined);
      if (waiting < 0) return { ...turn, steps: [...steps, { kind: 'tool', at, text: '', output }] };
      return { ...turn, steps: steps.map((step, i) => (i === waiting ? { ...step, output } : step)) };
    }

    case 'report_data':
      return { ...turn, report: event.data };

    default:
      return turn;
  }
}

/** Models sometimes write a call into their answer in place of making it. */
export function cleanText(text: string): string {
  return text
    .replace(/call:default_api:[\w!:#-]+(?:\s*\{[\s\S]*?\})?/g, '')
    .replace(/call:default_api:\S+/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** The heading of a report. Some reports have no title of their own, or only the name of the data. */
export function headlineOf(report: AnalysisReport, question: string): string {
  return report.title && !/^analysis( report)?\s*:/i.test(report.title) ? report.title : question || report.question;
}

/** Too long to be set in large type. */
export const isLongHeadline = (headline: string) => headline.length > 90;

const KEY = 'analysis';

/** Keeps the questions and reports while the tab is open, so that a reload does not lose them. */
export function saveSession(session: Session | null): void {
  try {
    if (session) sessionStorage.setItem(KEY, JSON.stringify(session));
    else sessionStorage.removeItem(KEY);
  } catch {
    // The storage is full or switched off. Only a reload is affected.
  }
}

export function loadSession(): Session | null {
  try {
    return restore(JSON.parse(sessionStorage.getItem(KEY) ?? 'null'));
  } catch {
    return null;
  }
}

/** A question that was still running when the page was reloaded has lost its connection. */
export function restore(session: Session | null): Session | null {
  if (!session?.turns?.length) return null;
  const turns = session.turns.map((turn): Turn => (turn.status === 'running' ? { ...turn, status: 'stopped', error: 'The page was reloaded before this was finished.' } : turn));
  return { ...session, turns };
}
