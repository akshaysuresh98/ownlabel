/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

export interface Line {
  slope: number;
  intercept: number;
  /** How closely the points follow the line, from 0 to 1. */
  r2: number;
}

/** The straight line that fits the points best (least squares), or null if there is none. */
export function fitLine(points: { x: number; y: number }[]): Line | null {
  if (points.length < 2) return null;
  const meanX = sum(points.map((p) => p.x)) / points.length;
  const meanY = sum(points.map((p) => p.y)) / points.length;
  const spreadX = sum(points.map((p) => (p.x - meanX) ** 2));
  const spreadY = sum(points.map((p) => (p.y - meanY) ** 2));
  if (spreadX < 1e-9) return null;

  const slope = sum(points.map((p) => (p.x - meanX) * (p.y - meanY))) / spreadX;
  const intercept = meanY - slope * meanX;
  const missed = sum(points.map((p) => (p.y - (slope * p.x + intercept)) ** 2));
  return { slope, intercept, r2: spreadY > 0 ? 1 - missed / spreadY : 1 };
}

/** The value between two points of a line chart, for example where a milestone meets it. */
export function valueAt(points: { x: number; y: number }[], x: number): number {
  const after = points.findIndex((p) => p.x >= x);
  if (after === 0) return points[0].y;
  if (after === -1) return points[points.length - 1].y;
  const [from, to] = [points[after - 1], points[after]];
  return from.y + ((x - from.x) / (to.x - from.x)) * (to.y - from.y);
}

/** Which part number `i` belongs to: with parts of 23, 41 and 36, number 25 is in the second one (1). */
export function partAt(parts: number[], i: number): number {
  let end = 0;
  const at = parts.findIndex((part) => i < (end += part));
  return at === -1 ? parts.length - 1 : at;
}

/** Round numbers for a scale from 0 to just above the highest value: 1840 gives 0, 500, 1000, 1500, 2000. */
export function ticks(highest: number, about = 4): number[] {
  const rough = Math.max(highest, 1e-9) / about;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const count = Math.max(1, Math.ceil(highest / step - 1e-9));
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}
