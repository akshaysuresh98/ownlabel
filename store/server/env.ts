/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { chooseAi } from './ai/choose';
import { loadEnvFiles } from './ai/env-files';

loadEnvFiles();

const { env } = process;

/** Everything the server reads from the environment. .env.example explains each one. */
export const settings = {
  port: Number(env.PORT) || 3000,
  ai: chooseAi(),
  trustProxy: Number(env.TRUST_PROXY) || 0,
};
