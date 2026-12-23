/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { Readable } from 'node:stream';
import type { ReadableStream } from 'node:stream/web';
import type { Request, RequestHandler } from 'express';
import { settings } from './env';
import { type GcsObjectRef, buildGcsObjectMediaUrl, formatGcsUri, isBucketProxyAllowed, parseGcsUri } from './gcs';
import { Problem } from './problems';

const HOST = /^[A-Za-z0-9.-]+(:\d{1,5})?$/;
const MAX_BYTES = 200 * 1024 * 1024;
const FAILED = 'The file could not be read from Cloud Storage.';

/**
 * The address the sandbox can reach this server at. PUBLIC_SERVER_URL wins.
 * Otherwise it comes from the request, and only if the headers look ordinary.
 * Without an address the sandbox can still download public files.
 */
export function publicUrlOf(req: Request): string | null {
  if (settings.publicUrl) return settings.publicUrl;
  const forwarded = req.headers['x-forwarded-proto'];
  const protocol = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : 'http';
  const { host } = req.headers;
  return ['http', 'https'].includes(protocol) && host && HOST.test(host) ? `${protocol}://${host}` : null;
}

/**
 * The access token of the service account that this server runs as on Google Cloud.
 *
 * SECURITY: it is only used here, on the server. It must never be written into
 * sandbox files, prompts or the sandbox's network settings.
 */
async function getAccessToken(): Promise<string | null> {
  try {
    const response = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      { headers: { 'Metadata-Flavor': 'Google' } },
    );
    if (response.ok) return ((await response.json()) as { access_token?: string }).access_token || null;
  } catch (error) {
    console.warn('[analyst] No service account to read Cloud Storage with:', error);
  }
  return null;
}

/**
 * Asks Cloud Storage for a file.
 *
 * SECURITY: the service account is only used for the buckets in GCS_ALLOWED_BUCKETS.
 * From any other bucket, only files that everyone can read come back.
 */
async function requestFile(ref: GcsObjectRef, signal?: AbortSignal): Promise<Response> {
  const token = isBucketProxyAllowed(ref.bucket, settings.allowedBuckets) ? await getAccessToken() : null;
  return fetch(buildGcsObjectMediaUrl(ref), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    redirect: 'error',
    signal,
  });
}

/** Reads a file for the Python on this server, which has no network of its own. */
export async function readCloudFile(ref: GcsObjectRef, signal: AbortSignal): Promise<Buffer> {
  const address = formatGcsUri(ref);
  let file: Response;
  try {
    file = await requestFile(ref, signal);
  } catch (error) {
    if (signal.aborted) throw error;
    console.error('[analyst] Cloud Storage could not be reached:', error);
    throw new Problem(`${address} could not be read. Try again.`, 502);
  }
  if (!file.ok) {
    throw new Problem(`${address} could not be read (${file.status}). Check the address, and that this server is allowed to read it.`, 502);
  }
  const tooLarge = new Problem(`${address} is over ${MAX_BYTES / 1024 / 1024} MB, which is too large for this server.`, 413);
  if (Number(file.headers.get('content-length')) > MAX_BYTES) throw tooLarge;
  const content = Buffer.from(await file.arrayBuffer());
  if (content.length > MAX_BYTES) throw tooLarge;
  return content;
}

/**
 * Passes a private Cloud Storage file on to agent/download_gcs.py.
 *
 * SECURITY: anyone can call this, so it only serves the buckets listed in
 * GCS_ALLOWED_BUCKETS. Errors from Cloud Storage are not passed on, because they
 * name the service account.
 */
export const downloadFile: RequestHandler = async (req, res) => {
  const parsed = parseGcsUri(req.query.gsUri);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  if (!isBucketProxyAllowed(parsed.ref.bucket, settings.allowedBuckets)) {
    res.status(400).json({ error: 'This server does not share files from that bucket.' });
    return;
  }

  let file: Response;
  try {
    file = await requestFile(parsed.ref);
  } catch (error) {
    console.error('[analyst] Cloud Storage could not be reached:', error);
    res.status(502).json({ error: FAILED });
    return;
  }
  if (!file.ok || !file.body) {
    res.status(file.status === 404 ? 404 : 502).json({ error: FAILED });
    return;
  }
  const length = Number(file.headers.get('content-length'));
  if (length > MAX_BYTES) {
    res.status(413).json({ error: 'The file is too large.' });
    return;
  }

  res.setHeader('Content-Type', 'application/octet-stream');
  if (length > 0) res.setHeader('Content-Length', length);
  Readable.fromWeb(file.body as ReadableStream)
    .on('error', (error) => {
      console.error('[analyst] The download from Cloud Storage broke off:', error);
      res.destroy(error);
    })
    .pipe(res);
};
