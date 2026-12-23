/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { brand } from '../../brand.config';
import type { Cell } from '../../lib/report';
import { isLabel } from './suggest';

const plain = new Intl.NumberFormat(brand.locale, { maximumFractionDigits: 2 });
const small = new Intl.NumberFormat(brand.locale, { maximumSignificantDigits: 3 });
const short = new Intl.NumberFormat(brand.locale, { notation: 'compact', maximumFractionDigits: 1 });
const ungrouped = new Intl.NumberFormat(brand.locale, { useGrouping: false, maximumFractionDigits: 2 });

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  return (value !== 0 && Math.abs(value) < 0.1 ? small : plain).format(value);
}

/** For an axis, where there is little room: 12K, 1.5M. */
export const formatShort = (value: number) => (Math.abs(value) >= 10_000 ? short.format(value) : formatNumber(value));

/** A value in a table. Years and numbers that name something get no separators: 2026, not 2,026. */
export function formatCell(value: Cell, column = ''): string {
  if (value === null || value === '') return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value !== 'number') return value;
  return isLabel(column) ? ungrouped.format(value) : formatNumber(value);
}

/** Whether a column has only numbers, which line up on the right. */
export const isNumeric = (rows: Cell[][], column: number) =>
  rows.some((row) => typeof row[column] === 'number') && rows.every((row) => row[column] == null || typeof row[column] === 'number');

/** The name of a column in a report: change_pct as change pct. */
export const formatColumn = (name: string) => name.replace(/_+/g, ' ').trim() || name;

/** 42 seconds as 0:42. */
export function formatTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function formatSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} bytes`;
  if (bytes < 1_000_000) return `${plain.format(Math.round(bytes / 1000))} KB`;
  return `${plain.format(Math.round(bytes / 100_000) / 10)} MB`;
}

export const count = (n: number, one: string, many = `${one}s`) => `${plain.format(n)} ${n === 1 ? one : many}`;

export function formatDate(date: string | undefined): string {
  const value = date ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T12:00:00` : date) : new Date();
  return Number.isNaN(value.getTime()) ? (date ?? '') : value.toLocaleDateString(brand.locale, { dateStyle: 'long' });
}

/** A safe name for a file made from the name of the data. */
export const fileName = (name: string) => name.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '') || 'report';
