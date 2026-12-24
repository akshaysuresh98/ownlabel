/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import type { RequestHandler } from 'express';
import type { PageEvent } from '../lib/events';
import type { AnalysisReport } from '../lib/report';
import { settings } from './env';
import type { DailyLimit } from './limit';
import { removeOldOutput, saveCharts } from './output';
import { Problem } from './problems';
import { engine } from './python/engine';
import { type AnalyzeRequest, readAnalyzeRequest } from './request';
import { clientIdOf, endRun, rememberEnvironment, startRun } from './runs';
import { addPictures, fallbackReport, readWorkspace } from './workspace';

type Send = (event: PageEvent) => void;

/** Answers POST /api/analyze with a stream of events that ends in a report or an error. */
export function analyze(limit: DailyLimit): RequestHandler {
  return async (req, res) => {
    removeOldOutput();
    const clientId = clientIdOf(req);
    let request: AnalyzeRequest;
    try {
      request = readAnalyzeRequest(req.body, clientId, settings.allowedBuckets);
      if (engine.problem) throw new Problem(`This server cannot run an analysis yet. If it is yours: ${engine.problem}`, 503);
      if (!limit.take()) {
        throw new Problem(`This server runs ${limit.limit} analyses a day, and today's are used up. Try again tomorrow.`, 429);
      }
    } catch (error) {
      if (!(error instanceof Problem)) throw error;
      res.status(error.status).json({ error: error.message });
      return;
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    const send: Send = (event) => {
      if (!res.destroyed) res.write(`data: ${JSON.stringify(event)}\n\n`);
    };
    // Proxies drop connections that stay silent while Claude thinks.
    const heartbeat = setInterval(() => res.write(':\n\n'), 15_000);

    const controller = new AbortController();
    const run = { clientId: clientId!, controller };
    startRun(request.runId, run);
    // Nobody can collect the report once the visitor has gone, so the run ends too.
    res.on('close', () => controller.abort());

    try {
      const report = await runAnalysis(request, clientId!, send, controller.signal);
      send({ type: 'report_data', data: { ...report, question: request.question } });
      send({ type: 'status', status: 'completed' });
    } catch (error) {
      if (!controller.signal.aborted) {
        if (!(error instanceof Problem)) console.error('[analyst] The analysis failed:', error);
        const message = error instanceof Problem ? error.message : 'Something went wrong on the server. Try again.';
        send({ type: 'error', message });
      }
    } finally {
      clearInterval(heartbeat);
      endRun(request.runId, run);
      res.end();
    }
  };
}

async function runAnalysis(request: AnalyzeRequest, clientId: string, send: Send, signal: AbortSignal): Promise<AnalysisReport> {
  const { question, datasetName } = request;
  const isFollowUp = request.environmentId !== undefined;

  const useEnvironment = (id: string) => {
    rememberEnvironment(id, clientId);
    send({ type: 'session', environmentId: id });
  };
  send({ type: 'info', message: isFollowUp ? 'Going back to your data' : 'Setting up a Python workspace' });

  const { files, text, isReportSaved } = await engine.run({ ...request, signal, send, useEnvironment });
  const workspace = readWorkspace(files, [...request.inlineFiles, ...request.cloudFiles].map((file) => file.name));

  // The workspace still holds the previous report, which must not pass for the answer to this question.
  if (isFollowUp && !isReportSaved) {
    throw new Problem('The follow-up stopped before it was finished. Your earlier report is still here. Try the question again.');
  }
  const report = workspace.report ?? fallbackReport(workspace, { question, datasetName, text });
  if (!report) throw new Problem('The analysis ran, but it did not produce a report. Try again, or ask something narrower.');
  return addPictures(report, saveCharts(workspace.pictures));
}
