/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AnalysisReport, ReportTable } from '../../lib/report';
import { PrintedChart } from '../charts/Chart';
import { formatCell, formatColumn, formatDate, isNumeric } from '../lib/format';
import { fitTable, leftOut } from '../lib/paper';
import { pieces, plainText } from '../lib/plain-text';
import { headlineOf, isLongHeadline } from '../lib/session';
import { Findings, NextSteps } from './Findings';
import { Markdown } from './Markdown';
import { Name } from './Name';

const MAX_ROWS = 20;

/** The whole report on paper. On the screen it only shows as a preview. */
export function PrintReport({ report, question, isPreview }: { report: AnalysisReport; question: string; isPreview: boolean }) {
  const { insights, charts, tables, recommendations, methodology } = report;
  const headline = headlineOf(report, question);
  return (
    <div className={isPreview ? 'print is-preview' : 'print'}>
      <header>
        <Name />
        <p>
          {report.dataset_name}, {formatDate(report.generated_at)}
        </p>
      </header>
      {headline !== question && <p className="question">{question}</p>}
      <h2 className={isLongHeadline(headline) ? undefined : 'print-title'}>{headline}</h2>
      <PaperText>{report.executive_summary}</PaperText>
      <Findings insights={insights} />
      {charts.map((chart, i) => (
        <PrintedChart key={i} chart={chart} />
      ))}
      {tables.map((table, i) => (
        <PaperTable key={i} {...table} />
      ))}
      {recommendations.length > 0 && (
        <section>
          <h3>What to do next</h3>
          <NextSteps items={recommendations} />
        </section>
      )}
      {methodology && (
        <section>
          <h3>How this was worked out</h3>
          <PaperText>{methodology}</PaperText>
        </section>
      )}
    </div>
  );
}

/** What Claude wrote. A table in it gets the same care as the others. */
function PaperText({ children }: { children: string }) {
  const plain = (text: string) => plainText(text, () => true);
  return pieces(children).map((piece, i) =>
    typeof piece === 'string' ? (
      <Markdown key={i}>{piece}</Markdown>
    ) : (
      <PaperTable key={i} columns={piece.columns.map(plain)} rows={piece.rows.map((row) => row.map(plain))} />
    ),
  );
}

function PaperTable({ title, columns, rows, caption }: Omit<ReportTable, 'title'> & { title?: string }) {
  const head = columns.map(formatColumn);
  const body = rows.slice(0, MAX_ROWS).map((row) => columns.map((name, c) => formatCell(row[c] ?? null, name)));
  const { widths, isSmall } = fitTable(head, body);
  const note = [caption, leftOut([body.length, rows.length], [widths.length, columns.length])].filter(Boolean).join(' ');
  const align = widths.map((_, c) => (isNumeric(rows, c) ? 'number' : undefined));
  return (
    <section>
      {title && <h3>{title}</h3>}
      <div className="paper-table">
        <table className={isSmall ? 'data is-small' : 'data'}>
          <colgroup>
            {widths.map((width, c) => (
              <col key={c} style={{ width: `${width * 100}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {widths.map((_, c) => (
                <th key={c} scope="col" className={align[c]}>
                  {head[c]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((row, r) => (
              <tr key={r}>
                {widths.map((_, c) => (
                  <td key={c} className={align[c]}>
                    {row[c]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <p className="note">{note}</p>}
    </section>
  );
}
