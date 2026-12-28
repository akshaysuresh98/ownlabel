/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { createServer } from 'node:http';
import path from 'node:path';
import express from 'express';
import { Declined } from './server/ai/problems';
import { LIMITS, answer, cleanHistory } from './server/assistant';
import { settings } from './server/env';
import { dailyLimit, rateLimit } from './server/rate-limit';

const { ai, port } = settings;
const isDev = process.argv.includes('--dev');
// Nobody waits longer than this for an answer in a shop.
const TIME_LIMIT = 90_000;

async function start() {
  const app = express();
  const server = createServer(app);
  const takeFromToday = dailyLimit(settings.dailyLimit);
  app.disable('x-powered-by');
  app.set('trust proxy', settings.trustProxy);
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
    if (!takeFromToday()) {
      res.status(429).json({ error: 'daily_limit' });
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
      if (error instanceof Declined) {
        res.status(422).json({ error: 'declined' });
        return;
      }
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

  // Claude Code answers with someone's own account. Then only this computer can open the shop.
  const address = ai.kind === 'claude-code' ? '127.0.0.1' : '0.0.0.0';
  server.listen(port, address, () => {
    console.log(`[store] Open http://localhost:${port}`);
    console.log(ai.problem ? `[store] The shop assistant is off. ${ai.problem}` : `[store] The shop assistant uses ${ai.name}.`);
  });
  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error(error.code === 'EADDRINUSE' ? `[store] Port ${port} is taken. Set PORT to another number.` : error);
    process.exit(1);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
