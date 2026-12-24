/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Puts a piece of Python into words. */

const STAGES: [pattern: RegExp, stage: string][] = [
  [/make_chart/, 'Drawing charts'],
  [/save_report/, 'Writing the report'],
  [/sklearn|statsmodels|RandomForest|KMeans|LinearRegression|LogisticRegression/, 'Building a model'],
  [/groupby|merge|pivot|pd\.|pandas|resample|save_table|\bdf\b/, 'Working out the numbers'],
];

export function stageOf(code: string): string | null {
  return STAGES.find(([pattern]) => pattern.test(code))?.[1] ?? null;
}

/** A few words about what a piece of code is for: the title it gives a chart or the report, or its first comment. */
export function subjectOf(code: string): string {
  if (/make_chart|save_report/.test(code)) {
    const titles = [...code.matchAll(/\btitle\s*=\s*(["'])(.+?)\1/g)].map((match) => match[2]);
    if (titles.length) return titles.join(', ');
  }
  const comment = /^\s*#(?!!)\s*(.{3,})$/m.exec(code)?.[1].trim() ?? '';
  return comment.length > 90 ? `${comment.slice(0, 89).trimEnd()}…` : comment;
}
