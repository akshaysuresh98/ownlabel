/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Checks that the colours in brand.config.ts keep all text readable (WCAG 2.2 AA) and all charts clear. */

import { brand } from '../brand.config';
import { contrast, difference } from '../lib/color';
import { onPaper, themeColors } from '../lib/theme';

const pairs: [label: string, front: string, back: string][] = [
  ['Text on the paper', 'ink', 'paper'],
  ['Text on a bar', 'ink', 'band'],
  ['Quiet text on the paper', 'muted', 'paper'],
  ['Quiet text on a bar', 'muted', 'band'],
  ['Highlighted text', 'on-marker', 'marker'],
  ['Highlighted text on a bar', 'on-marker', 'marker-band'],
  ['Buttons', 'paper', 'ink'],
  ['Errors on the paper', 'alert', 'paper'],
  ['Errors on a bar', 'alert', 'band'],
  ['The Stop button', 'on-alert', 'alert'],
];

let failed = 0;
const report = (ok: boolean, measured: string, label: string) => {
  if (!ok) failed++;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${measured.padStart(5)}  ${label}`);
};

// Printed pages have the same colours, unless the brand's own paper is not white.
const isWhite = brand.theme.paper.toUpperCase() === '#FFFFFF';
for (const [where, { theme }] of Object.entries({ screen: brand, ...(isWhite ? {} : { 'printed page': onPaper(brand) }) })) {
  const colors = themeColors({ ...brand, theme });
  console.log(`On the ${where}, text needs a contrast of 4.5 or more`);
  for (const [label, front, back] of pairs) {
    const ratio = contrast(colors[front], colors[back]);
    report(ratio >= 4.5, ratio.toFixed(2), `${label} (${colors[front]} on ${colors[back]})`);
  }
  const first = contrast(theme.charts[0], colors.paper);
  console.log('\nThe first chart colour is used most, and needs 3 or more');
  report(first >= 3, first.toFixed(2), `${theme.charts[0]} on ${colors.paper}\n`);
}

console.log('Chart colours next to each other need a difference of 15 or more');
const { charts } = brand.theme;
charts.slice(1).forEach((color, i) => {
  const apart = difference(charts[i], color);
  report(apart >= 15, apart.toFixed(1), `${charts[i]} and ${color}`);
});

if (failed) {
  console.error(`\n${failed} failed. Change those colours in brand.config.ts.`);
  process.exit(1);
}
console.log('\nEverything is easy to read.');
