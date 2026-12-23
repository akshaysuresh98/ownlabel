/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useDeferredValue, useState } from 'react';
import type { AnalysisReport, ReportTable } from '../../lib/report';
import { Chart } from '../charts/Chart';
import { count, fileName, formatCell, formatTime } from '../lib/format';
import { PdfProblem } from '../lib/plain-text';
import { type Turn, headlineOf, isLongHeadline } from '../lib/session';
import { DataTable } from './DataTable';
import { Findings, NextSteps } from './Findings';
import { Markdown } from './Markdown';
import { PrintReport } from './PrintReport';
import { Steps } from './Steps';
import { type Tab, Tabs } from './Tabs';

type Part = 'overview' | 'charts' | 'tables' | 'findings' | 'steps' | 'print';

const FIGURES = 4;
const CHARTS = 2;
const NEXT_STEPS = 4;

export function Report({ turn, report }: { turn: Pick<Turn, 'question' | 'steps' | 'took'>; report: AnalysisReport }) {
  const [part, setPart] = useState<Part>('overview');
  const { question, steps, took } = turn;
  const { charts, tables, insights, recommendations } = report;
  const headline = headlineOf(report, question);

  const tabs: Tab<Part>[] = [
    { id: 'overview', label: 'Overview' },
    ...(charts.length ? [{ id: 'charts' as const, label: 'Charts', count: charts.length }] : []),
    ...(tables.length ? [{ id: 'tables' as const, label: 'Tables', count: tables.length }] : []),
    ...(insights.length || recommendations.length || report.methodology ? [{ id: 'findings' as const, label: 'Findings', count: insights.length || undefined }] : []),
    ...(steps.length ? [{ id: 'steps' as const, label: 'Steps' }] : []),
    { id: 'print', label: 'Print' },
  ];

  return (
    <article className="report">
      <header className="report-head">
        {headline !== question && <p className="question">{question}</p>}
        <h1 tabIndex={-1} id="answer" className={isLongHeadline(headline) ? 'is-long' : undefined}>
          {headline}
        </h1>
        <Markdown>{report.executive_summary}</Markdown>
        <Downloads report={report} question={question} />
      </header>

      <Tabs label="Parts of the report" tabs={tabs} open={part} onOpen={(id) => setPart(id)}>
        {part === 'overview' && <Overview report={report} onOpen={setPart} />}
        {part === 'charts' && charts.map((chart, i) => <Chart key={i} chart={chart} />)}
        {part === 'tables' && <TableList tables={tables} />}
        {part === 'findings' && <AllFindings report={report} />}
        {part === 'steps' && (
          <section>
            <p className="note">
              {count(steps.length, 'step')}
              {took !== undefined && `, ${formatTime(took)} from question to answer`}. Open one to see its code and output.
            </p>
            <Steps steps={steps} />
          </section>
        )}
        {part === 'print' && (
          <button type="button" className="button is-main" onClick={() => window.print()}>
            Print this report
          </button>
        )}
      </Tabs>

      {/* Always here, so that the browser's own Print works from every part. */}
      <PrintReport report={report} question={question} isPreview={part === 'print'} />
    </article>
  );
}

function Downloads({ report, question }: { report: AnalysisReport; question: string }) {
  const [isWorking, setIsWorking] = useState(false);
  const [problem, setProblem] = useState('');
  const name = fileName(report.dataset_name);

  const savePdf = async () => {
    if (isWorking) return;
    setIsWorking(true);
    setProblem('');
    try {
      const { makePdf } = await import('../lib/pdf');
      save(await makePdf(report, question), `${name}_report.pdf`);
    } catch (error) {
      console.error('The PDF could not be made:', error);
      const reason = error instanceof PdfProblem ? error.message : 'The PDF could not be made.';
      setProblem(`${reason} Open Print, and choose “Save as PDF” there.`);
    }
    setIsWorking(false);
  };

  return (
    <div className="downloads">
      <button type="button" className="button" onClick={savePdf} aria-disabled={isWorking}>
        {isWorking ? 'Making the PDF' : 'Save as PDF'}
      </button>
      <button type="button" className="button" onClick={() => save(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }), `${name}.json`)}>
        Save the data
      </button>
      <p role="status">{problem}</p>
    </div>
  );
}

function save(content: Blob, name: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(content);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

function Overview({ report, onOpen }: { report: AnalysisReport; onOpen(part: Part): void }) {
  const { insights, charts, recommendations, tables } = report;
  const figures = insights.filter(({ value }) => value);
  const isBare = !insights.length && !charts.length;
  return (
    <>
      <Findings insights={(figures.length ? figures : insights).slice(0, FIGURES)} />
      {charts.slice(0, CHARTS).map((chart, i) => (
        <Chart key={i} chart={chart} />
      ))}
      {charts.length > CHARTS && (
        <button type="button" className="link" onClick={() => onOpen('charts')}>
          See all {charts.length} charts
        </button>
      )}
      {isBare && tables[0] && <Table table={tables[0]} />}
      {recommendations.length > 0 && (
        <section>
          <h2>What to do next</h2>
          <NextSteps items={recommendations.slice(0, NEXT_STEPS)} />
          {recommendations.length > NEXT_STEPS && (
            <button type="button" className="link" onClick={() => onOpen('findings')}>
              See all {recommendations.length}
            </button>
          )}
        </section>
      )}
    </>
  );
}

function AllFindings({ report: { insights, recommendations, methodology } }: { report: AnalysisReport }) {
  return (
    <>
      <Findings insights={insights} />
      {recommendations.length > 0 && (
        <section>
          <h2>What to do next</h2>
          <NextSteps items={recommendations} />
        </section>
      )}
      {methodology && (
        <section>
          <h2>How this was worked out</h2>
          <Markdown>{methodology}</Markdown>
        </section>
      )}
    </>
  );
}

function Table({ table: { title, columns, rows, caption } }: { table: ReportTable }) {
  return (
    <section className="table">
      <h3>{title}</h3>
      {caption && <p className="note">{caption}</p>}
      <DataTable label={title} columns={columns} rows={rows} />
    </section>
  );
}

function TableList({ tables }: { tables: ReportTable[] }) {
  const [search, setSearch] = useState('');
  const words = useDeferredValue(search).trim().toLowerCase();
  const has = (table: ReportTable, row: ReportTable['rows'][number]) =>
    row.some((value, i) => String(value ?? '').toLowerCase().includes(words) || formatCell(value, table.columns[i]).toLowerCase().includes(words));
  const found = tables.map((table) => ({ ...table, rows: words ? table.rows.filter((row) => has(table, row)) : table.rows }));
  const total = found.reduce((sum, { rows }) => sum + rows.length, 0);
  return (
    <>
      <div className="search">
        <label htmlFor="table-search">Find in all tables</label>
        <input id="table-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        <p role="status">{words && (total ? count(total, 'row') : `No row has “${search.trim()}” in it.`)}</p>
      </div>
      {found.map((table, i) => (table.rows.length || !words ? <Table key={i} table={table} /> : null))}
    </>
  );
}
