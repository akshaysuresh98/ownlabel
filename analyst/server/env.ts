/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { chooseAi } from './ai/choose';
import { loadEnvFiles } from './ai/env-files';
import { parseAllowedBuckets } from './gcs';

loadEnvFiles();

const { env } = process;
const dailyLimit = Number.parseInt(env.DAILY_QUOTA_LIMIT ?? '', 10);

/** Everything the server reads from the environment. .env.example explains each one. */
export const settings = {
  port: Number(env.PORT) || 3000,
  ai: chooseAi(),
  dailyLimit: Number.isNaN(dailyLimit) ? null : dailyLimit,
  allowedBuckets: parseAllowedBuckets(env.GCS_ALLOWED_BUCKETS),
  trustProxy: Number(env.TRUST_PROXY) || 0,
};
