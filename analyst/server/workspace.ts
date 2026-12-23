/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

/** Finds the report, the pictures and the tables in what the agent left behind. */

import path from 'node:path';
import { isNumeric, parseCsv } from '../lib/csv';
import { type AnalysisReport, type ReportTable, readReport } from '../lib/report';

export interface Workspace {
  report: AnalysisReport | null;
  /** By file name, without the folder. */
  pictures: Map<string, Buffer>;
  /** The CSV files with results. */
  results: Map<string, string>;
}

/** The visitor's own files are not results, whatever happened to the analysis. */
export function readWorkspace(files: Map<string, Buffer>, visitorsFiles: string[] = []): Workspace {
  const workspace: Workspace = { report: null, pictures: new Map(), results: new Map() };
  const otherTables = new Map<string, string>();

  for (const [rawPath, content] of files) {
    const file = rawPath.replace(/^\.\//, '');
    const name = path.posix.basename(file);
    if (name === 'report.json') {
      try {
        workspace.report = readReport(JSON.parse(content.toString('utf8')));
      } catch (error) {
        console.error('[analyst] report.json could not be read:', error);
      }
    } else if (file.includes('charts/') && /\.(png|jpe?g)$/i.test(name)) {
      workspace.pictures.set(name, content);
    } else if (/\.csv$/i.test(name)) {
      if (file.includes('data/analysis/')) workspace.results.set(name, content.toString('utf8'));
      else if (!visitorsFiles.includes(name)) otherTables.set(name, content.toString('utf8'));
    }
  }
  if (!workspace.results.size) workspace.results = otherTables;
  return workspace;
}

/** The last report that the agent wrote out in its answer, as a block of JSON. */
export function reportInText(text: string): AnalysisReport | null {
  const blocks = [...text.matchAll(/```json\s*\n([\s\S]*?)\n\s*```/g)].reverse();
  for (const [, block] of blocks) {
    try {
      const parsed: unknown = JSON.parse(block);
      const report = readReport(Array.isArray(parsed) ? parsed.at(-1) : parsed);
      if (report) return report;
    } catch {
      // Not valid JSON, so not the report.
    }
  }
  return null;
}

/** Adds the address of each picture, and any picture that the report forgot to mention. */
export function addPictures(report: AnalysisReport, addresses: Map<string, string>): AnalysisReport {
  const mentioned = new Set(report.charts.map((chart) => path.posix.basename(chart.file)));
  return {
    ...report,
    charts: [
      ...report.charts.map((chart) => ({ ...chart, image: addresses.get(path.posix.basename(chart.file)) })),
      ...[...addresses]
        .filter(([name]) => !mentioned.has(name))
        .map(([name, image]) => ({ title: titleOf(name), file: `charts/${name}`, caption: '', type: '', image })),
    ],
  };
}

function titleOf(fileName: string): string {
  const words = path.posix.parse(fileName).name.replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const MAX_ROWS = 20;

function readTable(name: string, csv: string): ReportTable {
  const { columns, rows } = parseCsv(csv);
  return {
    title: titleOf(name),
    columns: columns.map((column) => column.name),
    rows: rows.slice(0, MAX_ROWS).map((row) => row.map((value) => (value === '' ? null : isNumeric(value) && !Number.isNaN(Number(value)) ? Number(value) : value))),
    caption: rows.length > MAX_ROWS ? `The first ${MAX_ROWS} of ${rows.length} rows.` : '',
  };
}

/** A plain report for when the agent did the work but never wrote it up. Null if there is nothing to show. */
export function fallbackReport(workspace: Workspace, said: { question: string; datasetName: string; text: string }): AnalysisReport | null {
  const { results, pictures } = workspace;
  const words = said.text.replace(/```[\s\S]*?```/g, '').trim();
  if (!results.size && !pictures.size && !words) return null;
  return {
    dataset_name: said.datasetName,
    question: said.question,
    title: '',
    executive_summary:
      words.length > 500
        ? `${words.slice(0, 500).replace(/\s+\S*$/, '')}…`
        : words || 'The analysis ran, but the agent did not write a summary. These are the tables and charts it made.',
    insights: [],
    charts: [],
    tables: [...results].map(([name, csv]) => readTable(name, csv)).filter((table) => table.columns.length),
    methodology: '',
    recommendations: [],
    generated_at: new Date().toISOString().slice(0, 10),
  };
}
