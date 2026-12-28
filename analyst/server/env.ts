/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { chooseAi } from './ai/choose';
import { loadEnvFiles } from './ai/env-files';
import { parseAllowedBuckets } from './gcs';
import { readDailyLimit } from './limit';

loadEnvFiles();

const { env } = process;
const ai = chooseAi();

/** Everything the server reads from the environment. .env.example explains each one. */
export const settings = {
  port: Number(env.PORT) || 3000,
  ai,
  // Each analysis with the API costs money, so there is a limit even when nobody thought of one.
  dailyLimit: readDailyLimit(env.DAILY_QUOTA_LIMIT, ai.kind === 'claude' ? 50 : null),
  allowedBuckets: parseAllowedBuckets(env.GCS_ALLOWED_BUCKETS),
  trustProxy: Number(env.TRUST_PROXY) || 0,
};
