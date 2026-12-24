/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Brand, brand } from '../brand.config';
import { contrast } from './color';
import { onPaper, themeColors, themeCss } from './theme';

const withTheme = (theme: Partial<Brand['theme']>): Brand => ({ ...brand, theme: { ...brand.theme, ...theme } });
const light = withTheme({ ink: '#103A2A', paper: '#FFFFFF', band: '#E1F2E7' });
const tinted = withTheme({ ink: '#103A2A', paper: '#FFF4DC', band: '#F3E3BD' });
const dark = withTheme({ ink: '#FFFFFF', paper: '#14213D', band: '#22345C', marker: '#FCA311', alert: '#FF9B8E', charts: ['#5CC8FF', '#FF9F43', '#7BE495', '#FFE066'] });

test('white paper needs nothing else for printing', () => {
  assert.deepEqual(onPaper(light).theme, light.theme);
  assert.ok(!themeCss(light).includes('@media print'));
});

test('a tinted brand prints on white and keeps its colours', () => {
  assert.deepEqual(onPaper(tinted).theme, { ...tinted.theme, paper: '#FFFFFF' });
  assert.ok(themeCss(tinted).includes('@media print{:root{--ink:#103A2A;--paper:#FFFFFF;'));
});

test('a dark brand prints dark on white, and everything can be read', () => {
  const colors = themeColors(onPaper(dark));
  assert.equal(colors.paper, '#FFFFFF');
  for (const [front, back] of [['ink', 'paper'], ['ink', 'band'], ['muted', 'paper'], ['muted', 'band'], ['alert', 'paper'], ['alert', 'band'], ['on-marker', 'marker']]) {
    assert.ok(contrast(colors[front], colors[back]) >= 4.5, `${front} on ${back}: ${contrast(colors[front], colors[back])}`);
  }
  for (const color of onPaper(dark).theme.charts) assert.ok(contrast(color, '#FFFFFF') >= 3, color);
  assert.ok(themeCss(dark).includes('.name-logo{'));
});

test('an ink that is easy to read also has a quiet tone that is easy to read', () => {
  for (const ink of ['#2E7D32', '#C2410C', '#4A5568', '#000000']) {
    const colors = themeColors(withTheme({ ink, paper: '#FFFFFF', band: '#F4F7F5' }));
    for (const back of ['paper', 'band']) assert.ok(contrast(colors.muted, colors[back]) >= 4.5, `${colors.muted}, from ${ink}, on the ${back}`);
  }
});
