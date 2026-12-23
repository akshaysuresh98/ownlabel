/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Checks that every theme in brand.config.ts keeps all text readable (WCAG 2.2 AA) and all charts clear. */

import { brand } from '../brand.config.ts';
import { contrast, difference } from '../lib/color.ts';
import { HEAT_STEPS, themeColors } from '../lib/theme.ts';

const steps = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

const text: [label: string, front: string, back: string][] = [
  ['Text on a sign', 'on-sign', 'sign'],
  ['Quiet text on a sign', 'sign-muted', 'sign'],
  ['Text on the paper', 'ink', 'paper'],
  ['Quiet text on the paper', 'muted', 'paper'],
  ['Text on a grey part of a chart', 'on-rest', 'rest'],
  ['Text in the strip and the footer', 'on-strip', 'strip'],
  ['Large numbers in the strip', 'strip-accent', 'strip'],
  ...steps(HEAT_STEPS).map((i): [string, string, string] => [`Heatmap, step ${i}`, `on-heat-${i}`, `heat-${i}`]),
  ...steps(4).map((i): [string, string, string] => [`Letter ${'ABCD'[i - 1]}`, `on-series-${i}`, `series-${i}`]),
];

let failed = 0;

for (const theme of brand.themes) {
  const colors = themeColors(theme);
  const problems: string[] = [];
  let count = 0;
  const check = (value: number, wanted: number, label: string, ...names: string[]) => {
    count++;
    if (value < wanted) {
      problems.push(`FAIL  ${value.toFixed(1)}, needs ${wanted}: ${label} (${names.map((name) => colors[name]).join(' and ')})`);
    }
  };

  for (const [label, front, back] of text) check(contrast(colors[front], colors[back]), 4.5, label, front, back);
  check(contrast(colors['sign-line'], colors.sign), 3, 'Outline of an empty square', 'sign-line', 'sign');
  // Each series also has a letter, so it doesn't rely on its colour alone.
  for (const i of steps(4)) {
    check(contrast(colors[`series-${i}`], colors.paper), 2, `Series ${'ABCD'[i - 1]} on the paper`, `series-${i}`, 'paper');
  }
  for (const i of steps(3)) {
    check(difference(colors[`series-${i}`], colors[`series-${i + 1}`]), 15, 'Series next to each other look alike', `series-${i}`, `series-${i + 1}`);
  }
  for (const i of steps(4)) {
    check(difference(colors[`opinion-${i}`], colors[`opinion-${i + 1}`]), 8, 'Opinions next to each other look alike', `opinion-${i}`, `opinion-${i + 1}`);
  }

  console.log(problems.length ? theme.name : `pass  ${theme.name}: ${count} checks`);
  for (const problem of problems) console.log(`  ${problem}`);
  failed += problems.length;
}

if (failed) {
  console.error(`\n${failed} failed. Change those colours in brand.config.ts.`);
  process.exit(1);
}
console.log('\nEverything is easy to read in all themes.');
