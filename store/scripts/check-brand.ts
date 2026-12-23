/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Checks that the colours in brand.config.ts keep all text readable (WCAG 2.2 AA). */

import { brand } from '../brand.config';
import { contrast } from '../lib/color';
import { themeColors } from '../lib/theme';

const colors = themeColors(brand);
const pairs: [label: string, text: string, background: string][] = [
  ['Text on the page', 'ink', 'paper'],
  ['Quiet text on the page', 'muted', 'paper'],
  ['Quiet text on a tinted panel', 'muted', 'wash'],
  ['Buttons and footer', 'paper', 'ink'],
  ...Object.keys(brand.theme.boxes).map(
    (name): [string, string, string] => [`Text on a ${name} box`, `on-${name}`, name],
  ),
];

let failed = 0;
for (const [label, text, background] of pairs) {
  const ratio = contrast(colors[text], colors[background]);
  const ok = ratio >= 4.5;
  if (!ok) failed++;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${ratio.toFixed(2).padStart(5)}  ${label} (${colors[text]} on ${colors[background]})`);
}

if (failed) {
  console.error(`\n${failed} of ${pairs.length} pairs are under 4.5. Make the colour lighter or darker in brand.config.ts.`);
  process.exit(1);
}
console.log(`\nAll ${pairs.length} pairs are easy to read.`);
