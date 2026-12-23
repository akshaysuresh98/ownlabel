/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, useState } from 'react';
import { type ColumnType, type Table, isBlank } from '../../lib/csv';
import type { DataFile } from '../lib/files';
import { count, formatSize } from '../lib/format';
import { mentionedColumns } from '../lib/suggest';
import { Tabs } from './Tabs';

const FIRST_ROWS = 30;
const TYPES: Record<ColumnType, string> = { number: 'Number', date: 'Date', text: 'Text', empty: 'Empty' };

/** The first rows of each file, so that you can see whether it was read the way you meant. */
export function Printout({ files, question, onInsert }: { files: DataFile[]; question: string; onInsert(column: string): void }) {
  const [openName, setOpenName] = useState('');
  const file = files.find(({ name }) => name === openName) ?? files[0];
  const content = <OneFile key={file.name} file={file} question={question} onInsert={onInsert} isNamed={files.length === 1} />;
  if (files.length === 1) return content;
  return (
    <Tabs label="Your files" tabs={files.map(({ name }) => ({ id: name, label: name }))} open={file.name} onOpen={setOpenName}>
      {content}
    </Tabs>
  );
}

interface FileProps {
  file: DataFile;
  question: string;
  onInsert(column: string): void;
  /** Without tabs, the heading says which file this is. */
  isNamed: boolean;
}

function OneFile({ file: { name, size, table, gsUri }, question, onInsert, isNamed }: FileProps) {
  return (
    <section className="printout">
      <h2 className={isNamed ? undefined : 'hidden'}>{name}</h2>
      {table ? (
        <>
          <p className="note">
            {count(table.rows.length, 'row')}, {count(table.columns.length, 'column')}, {formatSize(size!)}. Click a column to use its name in your question.
          </p>
          <Rows table={table} question={question} label={`The first rows of ${name}`} onInsert={onInsert} />
          {table.rows.length > FIRST_ROWS && <p className="note">These are the first {FIRST_ROWS} rows. The analysis uses all of them.</p>}
        </>
      ) : (
        <p>
          The analysis reads <code>{gsUri}</code> when it starts, so there is nothing to show yet.
        </p>
      )}
    </section>
  );
}

interface RowsProps {
  table: Table;
  question: string;
  label: string;
  limit?: number;
  onInsert?(column: string): void;
}

/** Rows of data on barred paper. The columns that the question mentions are marked. */
export function Rows({ table: { columns, rows }, question, label, limit = FIRST_ROWS, onInsert }: RowsProps) {
  const marked = mentionedColumns(question, columns.map(({ name }) => name));
  const classOf = (i: number) => [columns[i].type === 'number' && 'number', marked.has(columns[i].name) && 'marked'].filter(Boolean).join(' ') || undefined;
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label={label}>
      <table className="rows">
        <thead>
          <tr>
            {columns.map(({ name, type, blanks }, i) => (
              <th key={i} scope="col" className={classOf(i)}>
                {onInsert ? (
                  <button type="button" onClick={() => onInsert(name)} title={`Use “${name}” in your question`}>
                    {name}
                  </button>
                ) : (
                  name
                )}
                <span>
                  {TYPES[type]}
                  {blanks > 0 && type !== 'empty' && `, ${blanks} blank`}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, limit).map((row, r) => (
            <tr key={r} style={{ '--row-number': r } as CSSProperties}>
              {row.map((value, i) => (
                <td key={i} className={classOf(i)}>
                  {isBlank(value) ? <span className="blank">blank</span> : value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
