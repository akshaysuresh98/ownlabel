/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

export interface Insight {
  title: string;
  detail: string;
  metric?: string;
  value?: string;
}

export type Cell = string | number | boolean | null;

/** What make_chart.py plotted, so that the page can draw the chart itself. */
export interface ChartData {
  type: 'bar' | 'barh' | 'line' | 'scatter' | 'pie' | 'heatmap';
  x: string;
  y: string[];
  xlabel: string;
  ylabel: string;
  columns: string[];
  rows: Cell[][];
}

export interface ReportChart {
  title: string;
  file: string;
  caption?: string;
  type?: string;
  /** Where the picture is, added by the server once it has fetched it from the sandbox. */
  image?: string;
  data?: ChartData;
}

export interface ReportTable {
  title: string;
  columns: string[];
  rows: Cell[][];
  caption?: string;
}

export interface AnalysisReport {
  dataset_name: string;
  question: string;
  title: string;
  executive_summary: string;
  insights: Insight[];
  charts: ReportChart[];
  tables: ReportTable[];
  methodology?: string;
  recommendations: string[];
  generated_at?: string;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '');
const list = <T>(value: unknown, read: (item: unknown) => T | null): T[] =>
  Array.isArray(value) ? value.map(read).filter((item) => item !== null) : [];
const cell = (value: unknown): Cell =>
  value === undefined || value === null ? null : typeof value === 'object' ? JSON.stringify(value) : (value as Cell);
const cells = (row: unknown): Cell[] | null => (Array.isArray(row) ? row.map(cell) : null);

/**
 * Turns whatever the agent wrote into a report that is safe to show. The report
 * comes from a model, so any part of it can be missing or have the wrong shape.
 */
export function readReport(raw: unknown): AnalysisReport | null {
  if (!isObject(raw)) return null;
  const report: AnalysisReport = {
    dataset_name: text(raw.dataset_name) || 'Dataset',
    question: text(raw.question),
    title: text(raw.title),
    executive_summary: text(raw.executive_summary),
    insights: list(raw.insights, readInsight),
    charts: list(raw.charts, readChart),
    tables: list(raw.tables, readTable),
    methodology: text(raw.methodology),
    recommendations: list(raw.recommendations, (item) => text(item) || null),
    generated_at: text(raw.generated_at),
  };
  const { title, executive_summary, insights, charts, tables } = report;
  return title || executive_summary || insights.length || charts.length || tables.length ? report : null;
}

function readInsight(raw: unknown): Insight | null {
  if (!isObject(raw)) return null;
  const insight = { title: text(raw.title), detail: text(raw.detail), metric: text(raw.metric), value: text(raw.value) };
  return insight.title || insight.detail || insight.value ? insight : null;
}

function readTable(raw: unknown): ReportTable | null {
  if (!isObject(raw)) return null;
  const table = { title: text(raw.title) || 'Table', columns: list(raw.columns, (name) => String(name)), rows: list(raw.rows, cells), caption: text(raw.caption) };
  return table.columns.length ? table : null;
}

function readChart(raw: unknown): ReportChart | null {
  if (!isObject(raw)) return null;
  const file = text(raw.file);
  const chart: ReportChart = {
    title: text(raw.title) || 'Chart',
    file,
    caption: text(raw.caption),
    type: text(raw.type),
    image: text(raw.image) || undefined,
    data: readChartData(raw.data) ?? undefined,
  };
  return chart.image || chart.data || file ? chart : null;
}

const CHART_TYPES = ['bar', 'barh', 'line', 'scatter', 'pie', 'heatmap'];

/** Null when the numbers cannot be drawn. The picture is shown instead. */
function readChartData(raw: unknown): ChartData | null {
  if (!isObject(raw) || !CHART_TYPES.includes(text(raw.type))) return null;
  const columns = list(raw.columns, (name) => String(name));
  const rows = list(raw.rows, cells);
  const y = list(raw.y, (name) => String(name));
  const x = text(raw.x);
  if (!rows.length || !y.length || ![x, ...y].every((name) => columns.includes(name))) return null;
  return { type: raw.type as ChartData['type'], x, y, xlabel: text(raw.xlabel), ylabel: text(raw.ylabel), columns, rows };
}
