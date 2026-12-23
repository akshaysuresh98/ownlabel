/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Something the PDF cannot hold. The message can be shown. */
export class PdfProblem extends Error {}

const STAND_INS: Record<string, string> = { '→': 'to', '←': 'from', '↑': 'up', '↓': 'down', '₩': 'KRW ', '₽': 'RUB ', '₺': 'TRY ', '\u202F': ' ', '\u2009': ' ', '\u2011': '-', '\u2010': '-' };

export interface TextTable {
  columns: string[];
  rows: string[][];
}

const isRow = (line = '') => /^[ \t]*\|.*\|[ \t]*$/.test(line);
const isRule = (line = '') => isRow(line) && /^[ \t|:-]+$/.test(line) && line.includes('-');
const cellsOf = (line: string) => line.trim().slice(1, -1).split('|').map((cell) => cell.trim());

/** A text in its order, with every Markdown table in it as a table. */
export function pieces(text: string): (string | TextTable)[] {
  const found: (string | TextTable)[] = [];
  const lines = text.split('\n');
  let words: string[] = [];
  const endText = () => {
    const paragraph = words.join('\n').trim();
    if (paragraph) found.push(paragraph);
    words = [];
  };
  for (let i = 0; i < lines.length; i++) {
    if (!isRow(lines[i]) || !isRule(lines[i + 1])) {
      words.push(lines[i]);
      continue;
    }
    endText();
    const table: TextTable = { columns: cellsOf(lines[i]), rows: [] };
    for (i += 2; isRow(lines[i]); i++) {
      const cells = cellsOf(lines[i]);
      table.rows.push(table.columns.map((_, c) => cells[c] ?? ''));
    }
    i--;
    found.push(table);
  }
  endText();
  return found;
}

/** The words of a text without its Markdown, in characters that a typeface has. */
export function plainText(text: string, hasCharacter: (character: string) => boolean): string {
  const words = text
    .replace(/^[ \t]*```.*(\n|$)/gm, '')
    .replace(/^[ \t]*\|[ \t|:-]*-[ \t|:-]*\|[ \t]*(\n|$)/gm, '')
    .replace(/^[ \t]*\|.*\|[ \t]*$/gm, (row) => cellsOf(row).filter(Boolean).join(', '))
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|`)(.+?)\1/g, '$2')
    .replace(/^\s{0,3}(#{1,6}|>)\s+/gm, '')
    .replace(/^\s*[*+-]\s+/gm, '• ');
  return [...words]
    .map((character) => {
      if (character === '\n' || hasCharacter(character)) return character;
      if (STAND_INS[character] !== undefined) return STAND_INS[character];
      if (/\p{L}/u.test(character)) throw new PdfProblem('This report has letters that the PDF typeface does not have.');
      return '';
    })
    .join('');
}
