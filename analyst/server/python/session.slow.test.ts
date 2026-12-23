/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Starts the real Python, so it is slower than the other tests and downloads the
// packages the first time. Run it with `npm run test:python`.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { PythonSession } from './session';

const text = (value: string) => Buffer.from(value);
const system = new Map([
  ['/.agents/skills/visualization/scripts/make_chart.py', readFileSync('agent/skills/visualization/scripts/make_chart.py')],
  ['/.agents/skills/reporting/scripts/build_report.py', readFileSync('agent/skills/reporting/scripts/build_report.py')],
  ['/.agents/request.json', text(JSON.stringify({ question: 'Which "one" sells $most?', dataset_name: 'Shops' }))],
]);
const sales = 'day;shop;revenue\n2026-01-01;Harbour;"1 200,50"\n2026-01-02;Old Town;30\n2026-01-03;Harbour;\n';

let session: PythonSession;
let firstLook = '';
before(async () => {
  session = new PythonSession(new Map([['data/sales.csv', text(sales)]]), system, readFileSync('server/python/start.py', 'utf8'));
  firstLook = await session.start();
});
after(() => session.close());

const run = async (code: string) => (await session.run(code)).output.trim();

test('the first look names each column, its kind and how to read the file', () => {
  assert.match(firstLook, /data\/sales\.csv: 3 rows, 3 columns\. Read it with pd\.read_csv\('data\/sales\.csv', sep=';'\)/);
  assert.match(firstLook, /day: date, 2026-01-01 to 2026-01-03/);
  assert.match(firstLook, /shop: text, 2 different: Harbour \(2\), Old Town \(1\)/);
  assert.match(firstLook, /revenue: .*1 blank/);
  assert.equal(JSON.parse(session.files.get('data/profile.json')!.toString()).row_count, 3);
});

test('variables stay between calls, and the value of the last line is shown', async () => {
  assert.equal(await run('total = 40'), '');
  assert.equal(await run('print("so far", total)\ntotal + 2'), 'so far 40\n42');
});

test('an error shows the line of the code that failed and nothing about the machinery', async () => {
  const { output, isError } = await session.run('import pandas as pd\npd.DataFrame({"a": [1]})["b"]');
  assert.equal(isError, true);
  assert.match(output, /^Traceback \(most recent call last\):\n {2}File "<exec>", line 2/);
  assert.match(output, /KeyError: 'b'/);
  assert.doesNotMatch(output, /_pyodide/);
});

test('tables, charts and findings end up in the report', async () => {
  const output = await run(`
df = pd.read_csv('data/sales.csv', sep=';')
by_shop = pd.Series([1200.5, 30], index=pd.Index(['Harbour', 'Old Town'], name='shop'), name='revenue')
save_table(by_shop, 'Revenue by shop')
make_chart(by_shop, 'bar', x='shop', y='revenue', title='Revenue by shop', ylabel='Revenue')
save_report('Harbour leads', 'Harbour sells most.', [{'title': 'Harbour', 'detail': 'Far ahead.', 'metric': 'Revenue', 'value': 1200.5}], ['Ask why.'])`);
  assert.match(output, /Report saved to/);
  const report = JSON.parse(session.files.get('data/report.json')!.toString());
  assert.equal(report.question, 'Which "one" sells $most?');
  assert.equal(report.title, 'Harbour leads');
  assert.deepEqual(report.tables[0].rows, [['Harbour', 1200.5], ['Old Town', 30]]);
  assert.equal(report.charts[0].data.rows.length, 2);
  assert.equal(session.files.get('charts/revenue_by_shop.png')!.subarray(1, 4).toString(), 'PNG');
});

test('a wrong column gets an error that lists the right ones', async () => {
  assert.match(await run("make_chart(by_shop, 'bar', x='shop', y='sales', title='x')"), /no column 'sales'\. The columns are: shop, revenue/);
});

test('files that the code deletes are gone here too', async () => {
  await run('import os\nos.remove("data/analysis/revenue_by_shop.csv")');
  assert.equal(session.files.has('data/analysis/revenue_by_shop.csv'), false);
});

test('the code cannot reach this computer, its keys or the network', async () => {
  const attempts = {
    'import os; os.system("whoami")': /There is no shell/,
    'import subprocess; subprocess.run(["whoami"])': /There is no shell/,
    // Only what Python sets for itself: nothing from the server's own environment.
    'import os; sorted(set(os.environ) - {"HOME", "MPLBACKEND", "LANG", "PATH", "PWD", "USER", "_", "LOGNAME", "LD_LIBRARY_PATH", "PYTHONINSPECT"})': /^\[\]$/,
    'import os; os.environ["PATH"]': /^'\/[a-z/:]*'$/,
    [`open(${JSON.stringify(process.cwd().replaceAll('\\', '/') + '/package.json')}).read()`]: /FileNotFoundError/,
    'import js; js.process': /AttributeError/,
    'from pyodide.code import run_js; run_js("1 + 1")': /Error/,
    'import urllib.request; urllib.request.urlopen("https://example.com", timeout=5)': /Error/,
    'import socket; socket.create_connection(("example.com", 80), timeout=5)': /Error/,
  };
  for (const [code, expected] of Object.entries(attempts)) assert.match(await run(code), expected, code);
});

test('code that never ends is stopped, and the files survive', async () => {
  const { output, isError } = await session.run('while True: pass', 1500);
  assert.equal(isError, true);
  assert.match(output, /longer than 1\.5 seconds.*variables are gone/);
  assert.match(await run('print(len(pd.read_csv("data/sales.csv", sep=";")))'), /3$/);
});

test('scikit-learn loads when it is imported', async () => {
  assert.match(await run('from sklearn.linear_model import LinearRegression\nround(float(LinearRegression().fit([[1], [2]], [2, 4]).coef_[0]), 3)'), /2\.0$/);
});
