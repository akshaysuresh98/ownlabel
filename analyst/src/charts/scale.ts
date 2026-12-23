/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Cell, ChartData } from '../../lib/report';
import { formatColumn } from '../lib/format';

/** Round numbers that cover a range, about as many as asked for. */
export function ticksFor(min: number, max: number, count: number): number[] {
  if (min === max) [min, max] = min === 0 ? [0, 1] : [Math.min(0, min), Math.max(0, max)];
  const rough = (max - min) / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = power * ([1, 2, 2.5, 5, 10].find((size) => size * power >= rough * 0.999) ?? 10);
  const first = Math.floor(min / step + 1e-9);
  const last = Math.ceil(max / step - 1e-9);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}

/** From a range of values to a range of pixels. */
export const scale = (from: [number, number], to: [number, number]) => (value: number) =>
  to[0] + ((value - from[0]) / (from[1] - from[0] || 1)) * (to[1] - to[0]);

/** About how wide a text is, in pixels. */
export const widthOf = (text: string, size = 14) => [...text].reduce((sum, char) => sum + (/[ilj.,:;'|! ]/.test(char) ? 0.3 : /[mwMW%]/.test(char) ? 0.85 : /[A-Z]/.test(char) ? 0.66 : 0.55), 0) * size;

/** Shortens a text to fit. */
export function fit(text: string, width: number, size = 14): string {
  if (widthOf(text, size) <= width) return text;
  let short = text;
  while (short.length > 1 && widthOf(`${short}…`, size) > width) short = short.slice(0, -1);
  return `${short.trimEnd()}…`;
}

/** How far apart to keep the labels of an axis, so that they do not touch: every one, every second one, and so on. */
export function labelStep(labels: string[], room: number): number {
  const widest = Math.max(...labels.map((label) => widthOf(label))) + 12;
  return Math.max(1, Math.ceil(widest / (room / labels.length)));
}

export const toNumber = (value: Cell | undefined): number | null => {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

export interface Series {
  name: string;
  values: (number | null)[];
}

/** The labels and values of a chart, by name. */
export function readSeries({ columns, rows, x, y }: ChartData): { labels: string[]; series: Series[] } {
  const column = (name: string) => columns.indexOf(name);
  return {
    labels: rows.map((row) => String(row[column(x)] ?? '')),
    series: y.map((name) => ({ name: formatColumn(name), values: rows.map((row) => toNumber(row[column(name)])) })),
  };
}

/** Bars run across the page when their labels need the room. */
export function runsAcross({ type }: ChartData, labels: string[]): boolean {
  return type === 'barh' || type === 'pie' || labels.length > 8 || labels.some((label) => label.length > 14);
}
