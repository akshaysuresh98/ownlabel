/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { brand } from '../brand.config.ts';
import { contrast, difference, mix, readableOn, scale } from './color.ts';
import { HEAT_STEPS, themeColors, themeCss } from './theme.ts';

test('contrast matches the known values of WCAG', () => {
  assert.equal(contrast('#000', '#FFFFFF'), 21);
  assert.equal(contrast('#777777', '#FFFFFF').toFixed(2), '4.48');
  assert.equal(contrast('#ABC', '#aabbcc'), 1);
});

test('mix blends like color-mix in CSS', () => {
  assert.equal(mix('#000000', '#FFFFFF', 0.5), '#808080');
  assert.equal(mix('#5BC2FF', '#000000', 1), '#5bc2ff');
  assert.throws(() => mix('blue', '#000000', 0.5), /not a colour/);
});

test('readableOn picks the clearer colour', () => {
  assert.equal(readableOn('#FFFFFF', ['#FFFFFF', '#000000']), '#000000');
  assert.equal(readableOn('#4A4A4A', ['#000000', '#FFFFFF']), '#FFFFFF');
});

test('difference is 0 for the same colour, and larger for different ones', () => {
  assert.equal(difference('#1261C9', '#1261c9'), 0);
  assert.ok(difference('#1261C9', '#E2571B') > difference('#1261C9', '#1F6DD6'));
});

test('a heatmap scale has even steps from paper to ink', () => {
  for (const [paper, ink] of [['#FFFFFF', '#000000'], ['#14283D', '#FFFFFF'], ['#F4F6F0', '#33261A']]) {
    const steps = scale(paper, ink, 6);
    const gaps = steps.slice(1).map((color, i) => difference(steps[i], color));
    assert.equal(steps.length, 6);
    assert.ok(Math.max(...gaps) - Math.min(...gaps) < 4, `${paper} to ${ink}: ${gaps.map((gap) => gap.toFixed(1))}`);
  }
});

test('every theme has the same colours, and the first one is the default', () => {
  const names = brand.themes.map((theme) => Object.keys(themeColors(theme)).join());
  assert.equal(new Set(names).size, 1);
  assert.ok(names[0].includes(`heat-${HEAT_STEPS}`));
  const css = themeCss(brand);
  assert.ok(css.includes(`:root{--sign:${brand.themes[0].sign}`));
  for (const theme of brand.themes.slice(1)) assert.ok(css.includes(`[data-theme=${theme.id}]{--sign:${theme.sign}`));
});

test('colours that are easy to read also have quiet tones that are easy to read', () => {
  const [theme] = brand.themes;
  for (const color of ['#C2410C', '#2E7D32', '#4A5568', '#000000']) {
    const colors = themeColors({ ...theme, sign: color, onSign: '#FFFFFF', ink: color, paper: '#FFFFFF' });
    assert.ok(contrast(colors['sign-muted'], color) >= 4.5, `${colors['sign-muted']} on a sign in ${color}`);
    assert.ok(contrast(colors['sign-line'], color) >= 3, `${colors['sign-line']} on a sign in ${color}`);
    assert.ok(contrast(colors.muted, '#FFFFFF') >= 4.5, `${colors.muted}, from ${color}, on the paper`);
  }
});
