/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ColumnType = 'number' | 'date' | 'text' | 'empty';

export interface Column {
  name: string;
  type: ColumnType;
  /** How many rows have nothing in this column. */
  blanks: number;
  /** How many different values there are. Counting stops at 1,000. */
  distinct: number;
}

export interface Table {
  columns: Column[];
  rows: string[][];
}

const SEPARATORS = [',', ';', '\t', '|'];

/** Splits delimited text into cells. Quoted cells may hold separators, line breaks and doubled quotes. */
export function splitCells(text: string, separator: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let isQuoted = false;

  const endRow = () => {
    row.push(cell);
    if (row.length > 1 || row[0].trim()) rows.push(row);
    row = [];
    cell = '';
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (isQuoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') cell += text[++i];
      else isQuoted = false;
    } else if (char === '"' && !cell.trim()) {
      isQuoted = true;
      cell = '';
    } else if (char === separator) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      endRow();
    } else {
      cell += char;
    }
  }
  if (cell || row.length) endRow();
  return rows;
}

/** The separator that cuts the first few lines into the most columns, and the same number in each. */
function findSeparator(text: string): string {
  const start = text.slice(0, 20_000);
  let best = ',';
  let bestScore = 0;
  for (const separator of SEPARATORS) {
    const widths = splitCells(start, separator).slice(0, 10).map((row) => row.length);
    const agree = widths.filter((width) => width === widths[0]).length / widths.length;
    const score = widths[0] > 1 ? widths[0] * agree ** 2 : 0;
    if (score > bestScore) [best, bestScore] = [separator, score];
  }
  return best;
}

export function parseCsv(text: string): Table {
  const clean = text.replace(/^\uFEFF/, '');
  const [header = [], ...body] = splitCells(clean, findSeparator(clean));
  const names = header.map((name, i) => name.trim() || `Column ${i + 1}`);
  const rows = body.map((row) => names.map((_, i) => (row[i] ?? '').trim()));
  return { columns: names.map((name, i) => describeColumn(name, rows, i)), rows };
}

function describeColumn(name: string, rows: string[][], index: number): Column {
  const seen = new Set<string>();
  let blanks = 0;
  let numbers = 0;
  let dates = 0;
  for (const row of rows) {
    const value = row[index];
    if (isBlank(value)) {
      blanks++;
      continue;
    }
    if (seen.size < 1000) seen.add(value);
    if (isNumeric(value)) numbers++;
    else if (isDate(value)) dates++;
  }
  // One odd value in twenty does not change what a column is.
  const enough = (rows.length - blanks) * 0.95;
  const type = !seen.size ? 'empty' : numbers >= enough ? 'number' : dates >= enough ? 'date' : 'text';
  return { name, type, blanks, distinct: seen.size };
}

export function isBlank(value: string): boolean {
  return value === '' || /^(n\/?a|nan|null|none|-)$/i.test(value);
}

/** Plain numbers, and numbers with a currency sign, thousands separators or a percent sign. */
export function isNumeric(value: string): boolean {
  const digits = value.replace(/^\((.*)\)$/, '-$1').replace(/[\s,\u00A0%]|\p{Sc}/gu, '');
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(digits);
}

const MONTH =
  '(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?)';
const DATE = new RegExp(
  [
    String.raw`^\d{4}[-/.]\d{1,2}([-/.]\d{1,2})?([T ]\d{1,2}:\d{2}.*)?$`,
    String.raw`^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}( \d{1,2}:\d{2}.*)?$`,
    String.raw`^\d{1,2}[ -]${MONTH}([ ,-]+\d{2,4})?$`,
    String.raw`^${MONTH}[ -]\d{1,4}(, ?\d{4})?$`,
  ].join('|'),
  'i',
);

export function isDate(value: string): boolean {
  return DATE.test(value);
}

/** Reads a file as text. Excel often saves CSV files in an older encoding than UTF-8. */
export function decodeText(bytes: ArrayBuffer): string {
  const [first, second] = new Uint8Array(bytes.slice(0, 2));
  if (first === 0xff && second === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (first === 0xfe && second === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
