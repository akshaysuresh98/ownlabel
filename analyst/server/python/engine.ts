/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { brand } from '../../brand.config';
import type { PageEvent } from '../../lib/events';
import type { AnalysisReport } from '../../lib/report';
import { chartTheme } from '../../lib/theme';
import { type Result, type Tool, startConversation } from '../ai/conversation';
import { AiProblem } from '../ai/problems';
import { MAX_BYTES, readCloudFile } from '../download';
import { settings } from '../env';
import { loadWorkspace, saveWorkspace } from '../output';
import { Problem } from '../problems';
import type { AnalyzeRequest } from '../request';
import { readWorkspace } from '../workspace';
import { BASE_PACKAGES, preparePackages } from './packages';
import { PythonSession, pythonProblem } from './session';

const MAX_CALLS = 12;
const MAX_MINUTES = 30;
/** Each analysis needs about 400 MB of memory. */
const MAX_AT_ONCE = 3;
const MAX_SHOWN = 12_000;
/** For all files of an analysis together. More would not fit into the memory that Python gets. */
const MAX_DATA = 2 * MAX_BYTES;
const REPORT = 'data/report.json';

const TOOL: Tool = {
  name: 'python',
  description: 'Runs Python code like a cell in a notebook and returns what it prints. Variables stay from one call to the next.',
  input: 'code',
};

const NO_REPORT_YET =
  'There is no report yet, so the reader sees nothing. Finish the work now, and call save_report(title, executive_summary, insights, recommendations) with what you found.';

export interface Job extends AnalyzeRequest {
  signal: AbortSignal;
  send(event: PageEvent): void;
  /** Is called with the id of the workspace, which a follow-up question comes back with. */
  useEnvironment(id: string): void;
}

export interface Outcome {
  /** Everything in the workspace at the end. */
  files: Map<string, Buffer>;
  /** What Claude said, without its code. */
  text: string;
  isReportSaved: boolean;
}

const { ai } = settings;
let running = 0;

/** Claude writes the code, and Python runs it in a locked-down process on this server. */
export const engine = {
  name: ai.name,
  /** What has to be done before it can run. Null when it is ready. */
  problem: ai.problem ?? pythonProblem,
  /** Work that can be done before the first question. */
  prepare: () => preparePackages(BASE_PACKAGES),
  async run(job: Job): Promise<Outcome> {
    if (running >= MAX_AT_ONCE) throw new Problem('This server is busy with other analyses. Try again in a minute.', 503);
    running++;
    const timeUp = AbortSignal.timeout(MAX_MINUTES * 60_000);
    try {
      return await run({ ...job, signal: AbortSignal.any([job.signal, timeUp]) });
    } catch (error) {
      if (error instanceof AiProblem) throw new Problem(error.message, 502);
      if (timeUp.aborted && !job.signal.aborted) throw new Problem(`This took longer than ${MAX_MINUTES} minutes, so it was stopped. Ask something narrower.`, 504);
      throw error;
    } finally {
      running--;
    }
  },
};

async function run(job: Job): Promise<Outcome> {
  const { signal, send } = job;
  const { files, earlier } = job.environmentId ? goBackTo(job.environmentId) : { files: await stageFiles(job), earlier: null };
  const session = new PythonSession(files, helpers(job), readFileSync(path.resolve('server/python/start.py'), 'utf8'));
  const close = () => session.close();
  signal.addEventListener('abort', close);
  try {
    const firstLook = await session.start();
    let text = '';
    /** What Claude said each time it had no more code to run. */
    const answers: string[] = [];
    let isNewReply = false;
    const conversation = startConversation({
      ai,
      instructions: readFileSync(path.resolve('server/python/instructions.md'), 'utf8'),
      tool: TOOL,
      signal,
      onText: (part) => {
        const gap = isNewReply && text ? '\n\n' : '';
        isNewReply = false;
        text += gap + part;
        send({ type: 'text', text: gap + part });
      },
      onThinking: (part) => send({ type: 'thinking', text: part }),
    });

    const ask = (input: string | Result[]) => {
      isNewReply = true;
      return conversation.send(input);
    };

    /** Runs one piece of code and tells the page. */
    const runCode = async (code: string): Promise<Omit<Result, 'id'>> => {
      send({ type: 'tool_call', code });
      const { output, isError } = await session.run(code);
      const shown = shorten(output);
      send({ type: 'tool_result', result: shown });
      return { output: shown, isError };
    };

    const before = files.get(REPORT);
    const isReportSaved = () => files.get(REPORT) !== before;
    let calls = 0;
    let wasReminded = false;
    send({ type: 'info', message: `${ai.name} is working on it` });
    let reply = await ask(promptFor(job, firstLook, earlier));
    while (!isReportSaved()) {
      if (!reply.calls.length) {
        answers.push(reply.text);
        if (wasReminded) break;
        wasReminded = true;
        reply = await ask(NO_REPORT_YET);
        continue;
      }
      const results: Result[] = [];
      for (const { id, input, problem } of reply.calls) {
        if (problem) results.push({ id, output: problem, isError: true });
        else if (calls >= MAX_CALLS) results.push({ id, output: 'That was the last call. The work ends here.', isError: true });
        else results.push({ id, ...(await runCode(input)) });
        calls++;
        if (isReportSaved()) break;
      }
      if (calls === MAX_CALLS - 3) results.at(-1)!.output += '\n\n[Only 3 calls are left. Save the report with one of them.]';
      if (isReportSaved() || calls > MAX_CALLS) break;
      reply = await ask(results);
    }

    // A follow-up that failed must not change what the next one starts from.
    if (isReportSaved() || !job.environmentId) {
      const id = job.environmentId ?? randomUUID();
      saveWorkspace(id, files);
      job.useEnvironment(id);
    }
    return { files, text: answers.join('\n\n').trim() || text, isReportSaved: isReportSaved() };
  } finally {
    signal.removeEventListener('abort', close);
    close();
  }
}

/** The workspace of an earlier question, without the tables and charts that answered it. */
function goBackTo(id: string): { files: Map<string, Buffer>; earlier: AnalysisReport | null } {
  const files = loadWorkspace(id);
  if (!files) throw new Problem('This session has expired, so its data is gone. Start a new analysis with the same files.', 404);
  const { report } = readWorkspace(files);
  for (const name of files.keys()) if (/^(charts|data\/analysis)\//.test(name)) files.delete(name);
  return { files, earlier: report };
}

async function stageFiles({ inlineFiles, cloudFiles, signal }: Job): Promise<Map<string, Buffer>> {
  const files = new Map(inlineFiles.map(({ name, content }) => [`data/${name}`, Buffer.from(content)]));
  let size = 0;
  for (const { name, ref } of cloudFiles) {
    const content = await readCloudFile(ref, signal);
    size += content.length;
    if (size > MAX_DATA) throw new Problem(`Together, these files are over ${MAX_DATA / 1024 / 1024} MB, which is too much for this server. Add fewer of them.`, 413);
    files.set(`data/${name}`, content);
  }
  return files;
}

/** What start.py needs to draw the charts and to write the report. */
function helpers({ question, datasetName }: Job): Map<string, Buffer> {
  const scripts = ['make_chart.py', 'build_report.py'];
  return new Map([
    ...scripts.map((name) => [`/helpers/${name}`, readFileSync(path.resolve('server/python', name))] as const),
    ['/helpers/chart_theme.json', Buffer.from(JSON.stringify(chartTheme(brand)))],
    ['/helpers/request.json', Buffer.from(JSON.stringify({ question, dataset_name: datasetName }))],
  ]);
}

export function promptFor({ question, datasetName }: Pick<Job, 'question' | 'datasetName'>, firstLook: string, earlier: AnalysisReport | null): string {
  const parts = [`# The question\n\n${question}`, `# The files of the dataset "${datasetName}"\n\n${firstLook}`];
  if (earlier) {
    const findings = earlier.insights.map(({ title, detail, value }) => `- ${title}: ${detail}${value ? ` (${value})` : ''}`);
    parts.push(
      [
        '# The report so far',
        `This is a follow-up. An earlier report answered "${earlier.question}". Its tables and charts are gone, so add the ones that this answer needs.`,
        `${earlier.title}\n${earlier.executive_summary}`,
        findings.join('\n'),
      ].join('\n\n'),
    );
  }
  return parts.join('\n\n');
}

/** Leaves out the middle of a long output. The start and the end say the most. */
export function shorten(output: string): string {
  if (output.length <= MAX_SHOWN) return output.trimEnd();
  const end = output.slice(-MAX_SHOWN / 3);
  return `${output.slice(0, (MAX_SHOWN * 2) / 3)}\n\n[${output.length - MAX_SHOWN} characters left out. Print less.]\n\n${end}`.trimEnd();
}
