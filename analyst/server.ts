/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { createServer } from 'node:http';
import path from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import { MAX_FILES } from './lib/limits';
import type { ServerStatus } from './lib/events';
import { analyze } from './server/analyze';
import { settings } from './server/env';
import { DailyLimit, visitorLimit } from './server/limit';
import { noticeFor } from './server/notice';
import { removeOldOutput, serveChart } from './server/output';
import { engine } from './server/python/engine';
import { cancelRun } from './server/runs';

const isDev = process.argv.includes('--dev');

async function start() {
  removeOldOutput();
  const limit = new DailyLimit(settings.dailyLimit, path.resolve('output/daily-count.json'));

  const app = express();
  const server = createServer(app);
  app.disable('x-powered-by');
  app.set('trust proxy', settings.trustProxy);
  // Before the files are read, because reading them takes work too.
  app.use('/api/analyze', visitorLimit({ limit: 10, windowMs: 10 * 60_000 }));
  // Room for every file at its largest, with its quotes and line breaks escaped.
  app.use(express.json({ limit: `${Math.round(MAX_FILES * 1.5)}mb` }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.get('/api/status', (_req, res) => {
    const status: ServerStatus = {
      ready: !engine.problem,
      problem: engine.problem,
      notice: noticeFor(settings.ai),
      used: limit.used,
      limit: limit.limit,
    };
    res.json(status);
  });
  app.post('/api/analyze', analyze(limit));
  app.post('/api/cancel', cancelRun);
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'There is nothing at this address.' });
  });
  app.get('/output/:folder/charts/:file', serveChart);
  app.use('/output', (_req, res) => {
    res.status(404).end();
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

  const onError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    const isTooLarge = error?.type === 'entity.too.large';
    if (!isTooLarge) console.error('[analyst]', error);
    res.status(isTooLarge ? 413 : error?.status || 500).json({
      error: isTooLarge ? 'These files are too large to send together. Remove some and try again.' : 'Something went wrong on the server. Try again.',
    });
  };
  app.use(onError);

  // Claude Code answers with someone's own account. Then only this computer can open the app.
  const address = settings.ai.kind === 'claude-code' ? '127.0.0.1' : '0.0.0.0';
  server.listen(settings.port, address, () => {
    console.log(`[analyst] Open http://localhost:${settings.port}`);
    if (engine.problem) console.log(`[analyst] Only the example report works so far. ${engine.problem}`);
    else {
      console.log(`[analyst] Analyses use ${[engine.name, settings.ai.model].filter(Boolean).join(', ')}`);
      engine.prepare().catch((error) => console.error('[analyst] The Python packages could not be downloaded:', error));
    }
  });
  // An analysis can take many minutes.
  server.setTimeout(0);
  server.requestTimeout = 0;
  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error(error.code === 'EADDRINUSE' ? `[analyst] Port ${settings.port} is taken. Set PORT to another number.` : error);
    process.exit(1);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
