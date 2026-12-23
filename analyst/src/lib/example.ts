/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { parseCsv } from '../../lib/csv';
import { type AnalysisReport, readReport } from '../../lib/report';
import type { DataFile } from './files';

export interface Example {
  file: DataFile;
  report: AnalysisReport;
}

/** The finished example in public/example. scripts/example.py makes it. */
export async function loadExample(): Promise<Example | null> {
  const [csv, json] = await Promise.all(['bakery-sales.csv', 'report.json'].map((name) => fetch(`/example/${name}`)));
  if (!csv.ok || !json.ok) return null;
  const content = await csv.text();
  const report = readReport(await json.json());
  return report && { file: { name: 'bakery-sales.csv', size: new Blob([content]).size, content, table: parseCsv(content) }, report };
}
