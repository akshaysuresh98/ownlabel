/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Runs one small analysis from start to end, to see if Claude can do the work here. */

import { settings } from '../server/env';
import { engine } from '../server/python/engine';
import { readWorkspace } from '../server/workspace';

const QUESTION = 'Which product sells best, and in which town?';
const SALES = `product,town,sold
Bread,North,420
Bread,South,310
Rolls,North,150
Rolls,South,290
Cake,North,80
Cake,South,95
`;

if (engine.problem) {
  console.error(`The analyst cannot run yet. ${engine.problem}`);
  process.exit(1);
}

console.log(`Asking ${[engine.name, settings.ai.model].filter(Boolean).join(', ')}: ${QUESTION}\nThis is a whole analysis, so it can take a few minutes.\n`);
const started = Date.now();
const stopwatch = () => `${Math.round((Date.now() - started) / 1000)} s`.padStart(6);
try {
  const { files } = await engine.run({
    question: QUESTION,
    datasetName: 'Test',
    inlineFiles: [{ name: 'sales.csv', content: SALES }],
    cloudFiles: [],
    signal: AbortSignal.timeout(15 * 60_000),
    useEnvironment() {},
    send(event) {
      if (event.type === 'info') console.log(`${stopwatch()}  ${event.message}`);
      if (event.type === 'tool_call') console.log(`${stopwatch()}  It runs a piece of Python`);
      if (event.type === 'tool_result' && /Traceback|Error/.test(event.result)) console.log(`${stopwatch()}  The Python had a mistake in it, which it can correct`);
    },
  });
  const { report } = readWorkspace(files, ['sales.csv']);
  if (!report) throw new Error('Claude answered, but it did not save a report. Try again.');
  console.log(`\n${report.title}\n${report.executive_summary}\n\nIt works. The report has ${report.charts.length} charts and ${report.tables.length} tables, and took ${stopwatch().trim()}.`);
  process.exit(0);
} catch (error) {
  console.error(`\nIt does not work yet. ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
