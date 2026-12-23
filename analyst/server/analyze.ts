/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import type { Request, RequestHandler } from 'express';
import type { PageEvent } from '../lib/events';
import type { AnalysisReport } from '../lib/report';
import { publicUrlOf } from './download';
import { type Engine, engine } from './engine';
import { settings } from './env';
import type { DailyLimit } from './limit';
import { removeOldOutput, saveCharts } from './output';
import { Problem } from './problems';
import { type AnalyzeRequest, readAnalyzeRequest } from './request';
import { ID, clientIdOf, endRun, rememberEnvironment, startRun } from './runs';
import { addPictures, fallbackReport, readWorkspace, reportInText } from './workspace';

type Send = (event: PageEvent) => void;

/** For the page, which shows it to the visitor and to whoever is setting the server up. */
const notReady = ({ problem }: Engine) => `This server cannot run an analysis yet. If it is yours: ${problem}`;

/** Answers POST /api/analyze with a stream of events that ends in a report or an error. */
export function analyze(limit: DailyLimit): RequestHandler {
  return async (req, res) => {
    removeOldOutput();
    const clientId = clientIdOf(req);
    let request: AnalyzeRequest;
    try {
      request = readAnalyzeRequest(req.body, clientId, settings.allowedBuckets);
      if (engine.problem) throw new Problem(notReady(engine), 503);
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
    // Proxies drop connections that stay silent while the agent thinks.
    const heartbeat = setInterval(() => res.write(':\n\n'), 15_000);

    const controller = new AbortController();
    const run = { clientId: clientId!, controller };
    startRun(request.runId, run);
    // Nobody can collect the report once the visitor has gone, so the run ends too.
    res.on('close', () => controller.abort());

    try {
      const report = await runAnalysis(request, req, clientId!, send, controller.signal);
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

async function runAnalysis(request: AnalyzeRequest, req: Request, clientId: string, send: Send, signal: AbortSignal): Promise<AnalysisReport> {
  const { question, datasetName } = request;
  const isFollowUp = request.environmentId !== undefined;

  let environmentId: string | undefined;
  const useEnvironment = (id: string | undefined) => {
    if (!id || id === environmentId || !ID.test(id)) return;
    environmentId = id;
    rememberEnvironment(id, clientId);
    send({ type: 'session', environmentId: id });
  };
  useEnvironment(request.environmentId);
  send({ type: 'info', message: isFollowUp ? 'Going back to your data' : 'Setting up a Python workspace' });

  const outcome = await engine.run({ ...request, serverUrl: publicUrlOf(req), signal, send, useEnvironment });
  const { files, text, isReportSaved, isCutShort } = outcome;
  if (!files) {
    const report = reportInText(text);
    if (report) return report;
    throw outcome.problem ?? new Problem('The analysis ended before it produced a report. Try again.');
  }
  const workspace = readWorkspace(files, [...request.inlineFiles, ...request.cloudFiles].map((file) => file.name));

  // The workspace still holds the previous report, which must not pass for the answer to this question.
  if (isFollowUp && !isReportSaved && !isSameQuestion(workspace.report?.question, question)) {
    throw new Problem('The follow-up stopped before it was finished. Your earlier report is still here. Try the question again.');
  }
  if (isCutShort && !workspace.report) {
    throw new Problem(`The connection to ${engine.name} dropped before the report was finished. Try again.`);
  }
  const report = workspace.report ?? reportInText(text) ?? fallbackReport(workspace, { question, datasetName, text });
  if (!report) throw new Problem('The analysis ran, but it did not produce a report. Try again, or ask something narrower.');
  return addPictures(report, saveCharts(workspace.pictures));
}

/** Quotes and line breaks are lost on the way through the command line, so they do not count. */
function isSameQuestion(a: string | undefined, b: string): boolean {
  const plain = (value: string) => value.toLowerCase().replace(/[`$\\"\s]+/g, ' ').trim();
  return a !== undefined && plain(a) === plain(b);
}
