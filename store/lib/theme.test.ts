/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brand } from '../brand.config';
import { contrast } from './color';
import { themeColors } from './theme';

test('an ink that is easy to read also has a quiet tone that is easy to read', () => {
  for (const ink of ['#2E7D32', '#C2410C', '#4A5568', '#000000']) {
    const colors = themeColors({ ...brand, theme: { ...brand.theme, ink, paper: '#FFFFFF' } });
    for (const back of ['paper', 'wash']) assert.ok(contrast(colors.muted, colors[back]) >= 4.5, `${colors.muted}, from ${ink}, on the ${back}`);
  }
});
