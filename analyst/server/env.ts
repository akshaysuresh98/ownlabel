/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { existsSync } from 'node:fs';
import { chooseAi } from './ai/choose';
import { parseAllowedBuckets } from './gcs';

// Values already set in the environment win, then .env.local, then .env.
for (const file of ['.env.local', '.env']) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const { env } = process;
const trimmedUrl = (url: string | undefined) => (url ?? '').trim().replace(/\/+$/, '');
const dailyLimit = Number.parseInt(env.DAILY_QUOTA_LIMIT ?? '', 10);

/** Everything the server reads from the environment. .env.example explains each one. */
export const settings = {
  port: Number(env.PORT) || 3000,
  ai: chooseAi(),
  geminiUrl: trimmedUrl(env.GEMINI_API_BASE_URL) || 'https://generativelanguage.googleapis.com/v1beta',
  dailyLimit: Number.isNaN(dailyLimit) ? null : dailyLimit,
  allowedBuckets: parseAllowedBuckets(env.GCS_ALLOWED_BUCKETS),
  publicUrl: trimmedUrl(env.PUBLIC_SERVER_URL || env.APP_URL),
  trustProxy: Number(env.TRUST_PROXY) || 0,
};
