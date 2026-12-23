/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Tables on paper, for printing and for the PDF. On paper nothing scrolls, so a table has to fit. */

import { formatNumber } from './format';

/** How many digits fit across the paper, in normal and in small text. */
const ROOM = { normal: 84, small: 124 };
/** The space between two columns. */
const GAP = 2;
/** A text up to this long stays on one line, like "Region 12". */
const SHORT_TEXT = 12;
/** Longer words, such as web addresses, may break. */
const LONGEST_WORD = 24;
/** Longer texts wrap. */
const LONGEST_TEXT = 44;

/** About how wide a text is, counted in digits. Capitals and Chinese characters are wider than those. */
export function digits(text: string): number {
  let width = 0;
  for (const character of text) width += /\p{Lo}/u.test(character) ? 1.8 : /[\p{Lu}mw%@]/u.test(character) ? 1.3 : 1;
  return width;
}

/** The widest word, in digits. A no-break space, as in 1 234, does not end a word. */
export const longestWord = (text: string) => Math.max(0, ...text.split(/[ \t\n]+/).map(digits));

const unbroken = (text: string) => (digits(text) <= SHORT_TEXT ? digits(text) : longestWord(text));
const largest = (cells: string[], measure: (text: string) => number) => cells.reduce((most, cell) => Math.max(most, measure(cell)), 0);

/**
 * Shares the width of the paper between the columns, so that no word or number has to break. If normal text
 * is too large for that, the table gets small text, and if that is too large as well, it loses its last columns.
 */
export function fitTable(head: string[], body: string[][]): { widths: number[]; isSmall: boolean } {
  const columns = head.map((name, i) => {
    const cells = [name, ...body.map((row) => row[i] ?? '')];
    return { min: Math.min(LONGEST_WORD, largest(cells, unbroken)) + GAP, max: Math.min(LONGEST_TEXT, largest(cells, digits)) + GAP };
  });
  const total = (key: 'min' | 'max') => columns.reduce((sum, column) => sum + column[key], 0);
  const isSmall = total('min') > ROOM.normal;
  const room = isSmall ? ROOM.small : ROOM.normal;
  while (total('min') > room) columns.pop();

  const [min, max] = [total('min'), total('max')];
  const widths = columns.map((column) => (max <= room ? column.max / max : (column.min + ((column.max - column.min) * (room - min)) / (max - min)) / room));
  return { widths, isSmall };
}

/** What a table on paper does not show, as [shown, all]. */
export function leftOut(rows: [number, number], columns: [number, number]): string {
  const parts = Object.entries({ rows, columns }).flatMap(([name, [shown, all]]) => (shown < all ? `${shown} of ${formatNumber(all)} ${name}` : []));
  return parts.length ? `The first ${parts.join(' and ')}.` : '';
}
