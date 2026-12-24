/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import path from 'node:path';
import { MAX_FILES, MAX_FILE_BYTES, MAX_QUESTION_LENGTH } from '../lib/limits';
import { type GcsObjectRef, isBucketAllowed, parseGcsUri } from './gcs';
import { Problem } from './problems';
import { ID, isTakenByAnother, ownsEnvironment } from './runs';

export interface AnalyzeRequest {
  question: string;
  datasetName: string;
  /** The page's own id for this run, used to cancel it. */
  runId?: string;
  /** Set for a follow-up question, which goes on in the same workspace. */
  environmentId?: string;
  inlineFiles: { name: string; content: string }[];
  cloudFiles: { name: string; ref: GcsObjectRef }[];
}

/** Checks what the page sent. Throws a Problem that says what is wrong with it. */
export function readAnalyzeRequest(body: any, clientId: string | null, allowedBuckets: ReadonlySet<string>): AnalyzeRequest {
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (!question) throw new Problem('Write a question first.');
  if (question.length > MAX_QUESTION_LENGTH) throw new Problem(`Keep the question under ${MAX_QUESTION_LENGTH} characters.`);
  if (!clientId) throw new Problem('The request has no valid x-client-id header.');

  const { environmentId, generationId } = body;
  if (environmentId && !ownsEnvironment(environmentId, clientId)) {
    throw new Problem('This session is no longer available. Start a new analysis with the same files.', 401);
  }
  const runId = typeof generationId === 'string' && ID.test(generationId) ? generationId : undefined;
  if (runId && isTakenByAnother(runId, clientId)) throw new Problem('This run id is already in use.', 409);

  const datasetName = typeof body.datasetName === 'string' && body.datasetName.trim() ? body.datasetName.trim().slice(0, 200) : 'Dataset';
  const request: AnalyzeRequest = { question, datasetName, runId, environmentId: environmentId || undefined, inlineFiles: [], cloudFiles: [] };
  if (request.environmentId) return request; // Its files are in the workspace already.

  const files = (Array.isArray(body.files) ? body.files : []).filter(
    (file: any) => typeof file?.name === 'string' && [file.content, file.gsUri].some((value) => typeof value === 'string' && value.trim()),
  );
  if (!files.length) throw new Problem('Add at least one CSV file.');
  if (files.length > MAX_FILES) throw new Problem(`Add at most ${MAX_FILES} files at a time.`);

  const names = safeFileNames(files.map((file: any) => file.name));
  files.forEach((file: any, i: number) => {
    if (file.gsUri) {
      const parsed = parseGcsUri(file.gsUri);
      if (!parsed.ok) throw new Problem(`${file.name}: ${parsed.error}`);
      if (!isBucketAllowed(parsed.ref.bucket, allowedBuckets)) {
        throw new Problem(`${file.name}: this server does not read files from the bucket "${parsed.ref.bucket}".`);
      }
      request.cloudFiles.push({ name: names[i], ref: parsed.ref });
    } else {
      if (Buffer.byteLength(file.content) > MAX_FILE_BYTES * 1.1) {
        throw new Problem(`${file.name} is over 1 MB. Put it in Google Cloud Storage and add its gs:// address.`, 413);
      }
      request.inlineFiles.push({ name: names[i], content: file.content });
    }
  });
  return request;
}

/** Names that are safe in the workspace, all different, and all ending in the ".csv" that start.py looks for. */
export function safeFileNames(names: string[]): string[] {
  const taken = new Set<string>();
  return names.map((name) => {
    const base = path.posix.basename(name).replace(/\.csv$/i, '').replace(/[^a-zA-Z0-9._-]/g, '_');
    const stem = /^\.*$/.test(base) ? 'dataset' : base;
    let safe = `${stem}.csv`;
    for (let i = 2; taken.has(safe); i++) safe = `${stem}_${i}.csv`;
    taken.add(safe);
    return safe;
  });
}
