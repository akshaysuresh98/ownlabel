/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Fragment } from 'react';
import { Chart } from '../charts/Chart';
import type { Example } from '../lib/example';
import { headlineOf } from '../lib/session';
import { findMentions } from '../lib/suggest';
import { Rows } from './Printout';

/** What you get for a file and a question, shown on a small file with a real answer. */
export function Sample({ example, onOpen, onUse }: { example: Example; onOpen(): void; onUse(): void }) {
  const { file, report } = example;
  return (
    <section className="sample">
      <p className="note">An example, with 12 weeks of sales from a bakery that has three branches</p>
      <Rows table={file.table!} question={report.question} label={`The first rows of ${file.name}`} limit={7} />
      <p className="question">
        <Marked question={report.question} columns={file.table!.columns.map(({ name }) => name)} />
      </p>
      <h2>{headlineOf(report, report.question)}</h2>
      <p className="lead">{report.executive_summary}</p>
      {report.charts[0] && <Chart chart={report.charts[0]} />}
      <div className="downloads">
        <button type="button" className="button" onClick={onOpen}>
          See the whole report
        </button>
        <button type="button" className="button" onClick={onUse}>
          Try it with this file
        </button>
      </div>
    </section>
  );
}

/** The question, with the same marks as the columns that it is about. */
function Marked({ question, columns }: { question: string; columns: string[] }) {
  const mentions = findMentions(question, columns).sort((a, b) => a.start - b.start);
  let at = 0;
  return (
    <>
      {mentions.map(({ start, end }) => {
        if (start < at) return null;
        const before = question.slice(at, start);
        at = end;
        return (
          <Fragment key={start}>
            {before}
            <mark>{question.slice(start, end)}</mark>
          </Fragment>
        );
      })}
      {question.slice(at)}
    </>
  );
}
