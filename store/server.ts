/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import express from 'express';
import { chooseAi } from './server/ai/choose';
import { LIMITS, answer, cleanHistory } from './server/assistant';
import { rateLimit } from './server/rate-limit';

// Values already set in the environment win, then .env.local, then .env.
for (const file of ['.env.local', '.env']) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const PORT = Number(process.env.PORT) || 3000;
// API_KEY and GEMINI_MODEL are older names. They still work.
const ai = chooseAi({
  ...process.env,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || process.env.API_KEY,
  AI_MODEL: process.env.AI_MODEL || process.env.GEMINI_MODEL,
});
const isDev = process.argv.includes('--dev');
// Nobody waits longer than this for an answer in a shop.
const TIME_LIMIT = 90_000;

async function start() {
  const app = express();
  const server = createServer(app);
  app.disable('x-powered-by');
  app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/chat-message', rateLimit({ limit: 20, windowMs: 60_000 }), async (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > LIMITS.messageLength) {
      res.status(400).json({ error: 'bad_message' });
      return;
    }
    if (ai.problem) {
      res.status(503).json({ error: 'not_configured' });
      return;
    }
    const controller = new AbortController();
    res.on('close', () => controller.abort());
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(TIME_LIMIT)]);
      const text = await answer(ai, cleanHistory(req.body?.history), message, signal);
      if (!text) throw new Error('The model sent an empty reply.');
      res.json({ text });
    } catch (error) {
      // Nobody is waiting for the answer any more.
      if (controller.signal.aborted) return;
      console.error('[store] Assistant request failed:', error);
      res.status(502).json({ error: 'assistant_failed' });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  if (isDev) {
    const vite = await import('vite');
    // Live reload goes through the same port, so that two of these apps can run side by side.
    const page = await vite.createServer({ server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
    app.use(page.middlewares);
  } else {
    const client = path.resolve('dist/client');
    app.use('/assets', express.static(path.join(client, 'assets'), { immutable: true, maxAge: '1y' }));
    app.use(express.static(client));
    app.use((_req, res) => {
      res.sendFile(path.join(client, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[store] Open http://localhost:${PORT}`);
    console.log(ai.problem ? `[store] The shop assistant is off. ${ai.problem}` : `[store] The shop assistant uses ${ai.name}.`);
  });
  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error(error.code === 'EADDRINUSE' ? `[store] Port ${PORT} is taken. Set PORT to another number.` : error);
    process.exit(1);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
