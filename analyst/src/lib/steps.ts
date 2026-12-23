/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Puts what the AI runs into words. It can be shell commands or Python, depending on the AI. */

const STAGES: [pattern: RegExp, stage: string][] = [
  [/make_chart/, 'Drawing charts'],
  [/build_report|save_report/, 'Writing the report'],
  [/curl|wget|gsutil|storage\.googleapis|download_gcs/, 'Loading the data'],
  [/profil(e|ing)/, 'Getting to know the data'],
  [/sklearn|statsmodels|RandomForest|KMeans|LinearRegression|LogisticRegression/, 'Building a model'],
  [/groupby|merge|pivot|pd\.|pandas|resample|save_table|\bdf\b/, 'Working out the numbers'],
  [/pip install/, 'Setting up'],
];

export function stageOf(code: string): string | null {
  return STAGES.find(([pattern]) => pattern.test(code))?.[1] ?? null;
}

/** The code and the file in a call, whichever names the AI gave them. */
export function readCall(raw: unknown): { code: string; file: string } {
  const outer = asRecord(raw);
  const inner = asRecord(outer.arguments);
  const find = (...names: string[]) => {
    for (const source of [outer, inner]) for (const name of names) if (source[name]) return String(source[name]);
    return '';
  };
  const file = find('path', 'file', 'TargetFile');
  const code = find('command', 'code', 'content');
  return { code: code || (Object.keys(outer).length && !file ? JSON.stringify(outer, null, 2) : ''), file };
}

const asRecord = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {});

/** A few words about what a piece of code is for: the title it gives a chart or report, or its first comment. */
export function subjectOf(code: string): string {
  if (/make_chart|save_report|build_report/.test(code)) {
    const titles = [...code.matchAll(/--title[ =]+(["'])(.+?)\1|\btitle\s*=\s*(["'])(.+?)\3/g)].map((match) => match[2] ?? match[4]);
    if (titles.length) return titles.join(', ');
  }
  const comment = /^\s*#(?!!)\s*(.{3,})$/m.exec(code)?.[1].trim() ?? '';
  return comment.length > 90 ? `${comment.slice(0, 89).trimEnd()}…` : comment;
}
