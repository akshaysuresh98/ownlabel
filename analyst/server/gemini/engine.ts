/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { brand } from '../../brand.config';
import { chartTheme } from '../../lib/theme';
import type { Ai } from '../ai/choose';
import type { Engine, Job, Outcome } from '../engine';
import { settings } from '../env';
import { GCS_MANIFEST_TARGET, SANDBOX_DATA_DIR, buildGcsManifest, isBucketProxyAllowed } from '../gcs';
import {
  type SandboxFile,
  environmentIdOf,
  fetchInteraction,
  fetchSandbox,
  interactionIdOf,
  readInteraction,
  startInteraction,
  textOf,
} from './api';
import { explainApiError, explainDownloadError } from './problems';
import { firstPrompt, followUpPrompt } from './prompts';
import { readTar } from './tar';

/** Gemini's own agent, which works in a sandbox at Google. */
export function geminiEngine({ name, problem }: Ai): Engine {
  return { name, problem, run };
}

async function run(job: Job): Promise<Outcome> {
  const { question, datasetName, inlineFiles, cloudFiles, signal, send } = job;
  const isFollowUp = job.environmentId !== undefined;
  let { environmentId } = job;
  const useEnvironment = (id: string | undefined) => {
    environmentId = id && id !== 'remote' ? id : environmentId;
    job.useEnvironment(environmentId);
  };

  const serverUrl = cloudFiles.length ? job.serverUrl : null;
  const response = await startInteraction(
    isFollowUp
      ? { prompt: followUpPrompt({ question, datasetName }), environmentId, signal }
      : {
          prompt: firstPrompt({
            question,
            datasetName,
            fileNames: [...inlineFiles, ...cloudFiles].map((file) => file.name),
            cloudFiles: cloudFiles.length,
          }),
          files: sandboxFiles(job, serverUrl),
          serverDomain: serverUrl ? new URL(serverUrl).hostname : undefined,
          signal,
        },
  );
  if (!response.ok) {
    const problem = await response.text();
    console.error(`[analyst] Gemini answered ${response.status}: ${problem.slice(0, 500)}`);
    throw explainApiError(response.status, problem, isFollowUp);
  }

  let interactionId: string | undefined;
  let isReportSaved = false;
  let isCutShort = false;
  let text = '';
  /** What the agent says after it has run something is a new paragraph. */
  let isNewParagraph = false;
  try {
    for await (const event of readInteraction(response)) {
      if (event.type === 'done') break;
      if (event.type === 'interaction' || event.type === 'complete') {
        useEnvironment(environmentIdOf(event.interaction));
        interactionId = interactionIdOf(event.interaction) ?? interactionId;
        // Parts of the text can go missing on the way. The finished interaction has all of it.
        const wholeText = event.type === 'complete' ? textOf(event.interaction) : '';
        if (wholeText.length > text.length) text = wholeText;
        continue;
      }
      if (event.type === 'text') text += (isNewParagraph && text ? '\n\n' : '') + event.text;
      if (event.type === 'text' || event.type === 'tool_call') isNewParagraph = event.type === 'tool_call';
      // build_report.py prints this line when it is done.
      if (event.type === 'tool_result' && event.result.includes('Report saved to') && event.result.includes('report.json')) {
        isReportSaved = true;
      }
      send(event);
      if (isReportSaved && environmentId) break;
    }
  } catch (error) {
    if (signal.aborted) throw error;
    // The report may be ready all the same, so look in the sandbox before giving up.
    console.warn('[analyst] The connection to Gemini dropped:', error);
    isCutShort = true;
  }

  if (!environmentId && interactionId) {
    useEnvironment(environmentIdOf((await fetchInteraction(interactionId, signal)) ?? undefined));
  }
  const outcome = { files: null, text, isReportSaved, isCutShort };
  if (!environmentId) return outcome;

  send({ type: 'info', message: 'Collecting the report' });
  const sandbox = await fetchSandbox(environmentId, signal);
  if (!sandbox.ok) return { ...outcome, problem: explainDownloadError(sandbox.status, await sandbox.text()) };
  return { ...outcome, files: readTar(Buffer.from(await sandbox.arrayBuffer())) };
}

/** The agent's own files, the brand's chart colours, and the visitor's data. */
function sandboxFiles({ inlineFiles, cloudFiles }: Job, serverUrl: string | null): SandboxFile[] {
  const file = (target: string, content: string): SandboxFile => ({ type: 'inline', content, target });
  const files = readFolder(path.resolve('agent'), '/.agents').map(([target, content]) => file(target, content));
  files.push(file('/.agents/chart_theme.json', JSON.stringify(chartTheme(brand))));
  for (const { name, content } of inlineFiles) files.push(file(`${SANDBOX_DATA_DIR}/${name}`, content));
  if (cloudFiles.length) {
    // The addresses travel as data in a JSON file, never inside code. The server's own
    // address is only added when it can serve at least one of the files.
    const canServe = cloudFiles.some(({ ref }) => isBucketProxyAllowed(ref.bucket, settings.allowedBuckets));
    const manifest = buildGcsManifest({
      serverUrl: canServe ? serverUrl : null,
      files: cloudFiles.map(({ name, ref }) => ({ ...ref, target: `${SANDBOX_DATA_DIR}/${name}` })),
    });
    files.push(file(GCS_MANIFEST_TARGET, manifest));
  }
  return files;
}

function readFolder(folder: string, target: string): [target: string, content: string][] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const source = path.join(folder, entry.name);
    const destination = `${target}/${entry.name}`;
    if (entry.isDirectory()) return entry.name === '__pycache__' ? [] : readFolder(source, destination);
    return [[destination, readFileSync(source, 'utf8')] as [string, string]];
  });
}
