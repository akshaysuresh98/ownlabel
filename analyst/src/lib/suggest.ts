/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ColumnType } from '../../lib/csv';
import type { AnalysisReport } from '../../lib/report';

interface Column {
  name: string;
  type: ColumnType;
  distinct?: number;
}

const MONEY = /revenue|sales|turnover|profit|amount|income|spend|cost|price/i;

/** First questions that use the real names in a file. Empty when there is nothing to go on. */
export function firstQuestions(columns: Column[]): string[] {
  // Money comes first, because that is usually what people want to know about.
  const numbers = columns
    .filter(({ name, type }) => type === 'number' && !isLabel(name))
    .map((column) => column.name)
    .sort((a, b) => Number(MONEY.test(b)) - Number(MONEY.test(a)));
  const date = columns.some((column) => column.type === 'date');
  // A column with a different value in every row, such as a name, does not divide the data into groups.
  const group = columns.find(({ type, distinct = 2 }) => type === 'text' && distinct > 1 && distinct <= 50)?.name;
  const [first, second] = numbers;
  if (!first) return [];
  return [
    date && `How has ${first} changed over time?`,
    group && `Which ${group} has the highest ${first}, and why?`,
    second && `Is there a link between ${first} and ${second}?`,
    `Is anything unusual in ${first}?`,
  ]
    .filter((question) => typeof question === 'string')
    .slice(0, 3);
}

/** Numbers that name something, or say when it was, are not amounts. */
export function isLabel(column: string): boolean {
  return /(^|[\s_-])(id|ids|code|zip|postcode|phone|year|month|day|week|hour|index|no|nr)$/i.test(column) || /[a-z]Id$/.test(column);
}

const TOPICS: { names: RegExp; columns: RegExp; questions: string[] }[] = [
  {
    names: /cycl|ride|ftp|fitness|heart|power|workout|training/,
    columns: /^(ftp|power|watts|heart_?rate)$/,
    questions: ['When was I at my best?', 'Which weeks had unusual training?', 'How do intensity and training time go together?'],
  },
  {
    names: /sales|revenue|order|customer|store|shop/,
    columns: /^(sales|revenue|price|quantity)$/,
    questions: ["What will next month's sales be?", 'Which values are unusual?', 'What drives sales the most?'],
  },
  {
    names: /user|traffic|event|click|session|log/,
    columns: /^(session_?id|event_?type|user_?id)$/,
    questions: ['How many people come back, and when do they stop?', 'Which hours and days are busiest?', 'Where do people leave?'],
  },
  {
    names: /stock|price|crypto|finance|budget|portfolio|expense/,
    columns: /^(close|amount|balance)$/,
    questions: ['When did it change the most?', 'What will the next period look like?', 'How is it divided between the categories?'],
  },
];

/** What to ask after a report, from the topic of the data or the columns of its tables. */
export function followUps(report: AnalysisReport, datasetName: string, columns: Column[]): string[] {
  const name = (datasetName || report.dataset_name).toLowerCase();
  const names = [...columns.map((column) => column.name), ...(report.tables[0]?.columns ?? [])].map((column) => column.toLowerCase());
  const topic = TOPICS.find((topic) => topic.names.test(name) || names.some((column) => topic.columns.test(column)));
  if (topic) return withoutAsked(topic.questions, report);

  const fromColumns = firstQuestions(columns.length ? columns : columnsOf(report));
  return withoutAsked(fromColumns.length ? fromColumns : ['Is anything unusual in this data?', 'Which patterns are the strongest?', 'What should I do next, based on this?'], report);
}

const withoutAsked = (questions: string[], report: AnalysisReport) => questions.filter((question) => question !== report.question);

function columnsOf(report: AnalysisReport): Column[] {
  const table = report.tables[0];
  if (!table) return [];
  return table.columns.map((name, i) => {
    const isNumber = table.rows.slice(0, 5).some((row) => typeof row[i] === 'number');
    return { name, type: /date|time|year|month|day/i.test(name) ? 'date' : isNumber ? 'number' : 'text' };
  });
}

/** The columns that a question talks about, whichever way they are written: unit_price, "unit price" or Unit Prices. */
export const mentionedColumns = (question: string, columns: string[]) => new Set(findMentions(question, columns).map(({ column }) => column));

/** Where in the question they are. */
export function findMentions(question: string, columns: string[]): { column: string; start: number; end: number }[] {
  return columns.flatMap((column) => {
    const words = column
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean);
    if (!words.length) return [];
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${words.join('[^\\p{L}\\p{N}]*')}(?:e?s)?(?![\\p{L}\\p{N}])`, 'giu');
    return [...question.matchAll(pattern)].map(({ index, 0: found }) => ({ column, start: index, end: index + found.length }));
  });
}
