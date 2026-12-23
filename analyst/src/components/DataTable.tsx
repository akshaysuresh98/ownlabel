/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { brand } from '../../brand.config';
import type { Cell } from '../../lib/report';
import { formatCell, formatColumn, isNumeric } from '../lib/format';
import { longestWord } from '../lib/paper';

interface Props {
  /** For a screen reader. */
  label: string;
  columns: string[];
  rows: Cell[][];
}

const FIRST_ROWS = 100;
const collator = new Intl.Collator(brand.locale, { numeric: true, sensitivity: 'base' });

/** A table that can be sorted by any of its columns. */
export function DataTable({ label, columns, rows }: Props) {
  const [sort, setSort] = useState<{ column: number; isDown: boolean } | null>(null);
  const [isWhole, setIsWhole] = useState(false);
  const isNumber = useMemo(() => columns.map((_, i) => isNumeric(rows, i)), [columns, rows]);
  const sorted = useMemo(() => (sort ? [...rows].sort((a, b) => compare(a[sort.column], b[sort.column], sort.isDown)) : rows), [rows, sort]);

  // Numbers start with the largest, and a third click goes back to the order of the report.
  const sortBy = (column: number) =>
    setSort((old) => {
      const isDownFirst = isNumber[column];
      if (old?.column !== column) return { column, isDown: isDownFirst };
      return old.isDown === isDownFirst ? { column, isDown: !isDownFirst } : null;
    });

  return (
    <>
      <div className="table-scroll" tabIndex={0} role="region" aria-label={label}>
        <table className="data">
          <thead>
            <tr>
              {columns.map((name, i) => {
                const direction = sort?.column === i ? (sort.isDown ? 'descending' : 'ascending') : undefined;
                return (
                  <th key={i} scope="col" className={isNumber[i] ? 'number' : undefined} aria-sort={direction}>
                    <button type="button" onClick={() => sortBy(i)}>
                      {formatColumn(name)}
                      <svg viewBox="0 0 10 14" width="10" height="14" aria-hidden="true">
                        <path d="M5 1 9 6H1Z" opacity={direction === 'ascending' ? 1 : 0.35} />
                        <path d="M5 13 1 8h8Z" opacity={direction === 'descending' ? 1 : 0.35} />
                      </svg>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {(isWhole ? sorted : sorted.slice(0, FIRST_ROWS)).map((row, r) => (
              <tr key={r}>
                {columns.map((name, i) => {
                  const text = formatCell(row[i] ?? null, name);
                  return (
                    <td key={i} className={isNumber[i] ? 'number' : wrapping(text)}>
                      {text}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > FIRST_ROWS && !isWhole && (
        <button type="button" className="link" onClick={() => setIsWhole(true)}>
          Show all {rows.length} rows
        </button>
      )}
    </>
  );
}

/** A short text stays on one line. A word that is too long for a column, such as a web address, breaks. */
const wrapping = (text: string) => (text.length <= 24 ? 'is-short' : longestWord(text) > 30 ? 'is-long' : undefined);

/** Empty cells go last, whichever way the column is sorted. */
function compare(a: Cell | undefined, b: Cell | undefined, isDown: boolean): number {
  const isEmpty = (value: Cell | undefined) => value === null || value === undefined || value === '';
  if (isEmpty(a) || isEmpty(b)) return Number(isEmpty(a)) - Number(isEmpty(b));
  const order = typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b));
  return isDown ? -order : order;
}
