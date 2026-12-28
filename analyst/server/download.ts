/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { settings } from './env';
import { type GcsObjectRef, buildGcsObjectMediaUrl, formatGcsUri, mayUseServiceAccount } from './gcs';
import { Problem } from './problems';

const MB = 1024 * 1024;
export const MAX_BYTES = 200 * MB;

/**
 * The access token of the service account that this server runs as on Google Cloud.
 *
 * SECURITY: it is only used here. It must never get into the files or the words
 * that Claude and its Python can see.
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
  const token = mayUseServiceAccount(ref.bucket, settings.allowedBuckets) ? await getAccessToken() : null;
  return fetch(buildGcsObjectMediaUrl(ref), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    redirect: 'error',
    signal,
  });
}

/** Reads a file for the Python on this server, which has no network of its own. */
export async function readCloudFile(ref: GcsObjectRef, signal: AbortSignal, maxBytes = MAX_BYTES): Promise<Buffer> {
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
  const tooLarge = new Problem(`${address} is over ${Math.round(maxBytes / MB)} MB, which is too large for this server.`, 413);
  if (Number(file.headers.get('content-length')) > maxBytes) {
    await file.body?.cancel();
    throw tooLarge;
  }
  // SECURITY: a compressed file can be small on the way and huge here, so count while it unpacks.
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = file.body?.getReader();
  for (let part = await reader?.read(); part?.value; part = await reader?.read()) {
    size += part.value.length;
    if (size > maxBytes) {
      await reader?.cancel();
      throw tooLarge;
    }
    parts.push(part.value);
  }
  return Buffer.concat(parts);
}
