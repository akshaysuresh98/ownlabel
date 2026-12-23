/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** A spreadsheet runs text that starts like this as a formula. An apostrophe in front stops that. */
const FORMULA = /^[=+\-@\t\r]/;

function field(value: string | number): string {
  if (typeof value === 'number') return String(value);
  const text = FORMULA.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const toCsv = (rows: (string | number)[][]): string => rows.map((row) => row.map(field).join(',')).join('\r\n');
