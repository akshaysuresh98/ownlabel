/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { brand } from '../brand.config.ts';
import { toCsv } from './csv.ts';
import { longestWord, number, percent, signed, slug } from './format.ts';
import { html } from './html.ts';

test('html escapes text, and leaves html as it is', () => {
  const name = '<img src=x onerror="alert(1)"> & Co';
  assert.equal(html`<b>${name}</b>`.text, '<b>&#60;img src=x onerror=&#34;alert(1)&#34;&#62; &#38; Co</b>');
  assert.equal(html`<ul>${['a', 'b'].map((one) => html`<li>${one}</li>`)}</ul>`.text, '<ul><li>a</li><li>b</li></ul>');
  assert.equal(html`${0}${null}${undefined}${false}${''}`.text, '0');
});

test('numbers are written the way the locale does', () => {
  const like = (value: number, options: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(brand.locale, options).format(value).replace('-', '−');
  assert.equal(number(1840), like(1840, {}));
  assert.equal(number(0.918, 2), like(0.918, { maximumFractionDigits: 2 }));
  assert.equal(percent(14.13, 1), like(0.1413, { style: 'percent', minimumFractionDigits: 1 }));
  assert.equal(signed(-11), '−11');
  assert.equal(signed(32), '+32');
  assert.equal(signed(0), '0');
});

test('slug works for any name', () => {
  assert.equal(slug('Kestrel & Töchter'), 'kestrel-tochter');
  assert.equal(slug('  Who automates?  '), 'who-automates');
  assert.equal(slug('株式会社'), '株式会社');
  assert.equal(slug('!!!'), 'report');
});

test('longestWord counts letters between spaces and hyphens', () => {
  assert.equal(longestWord('Over half of organisations'), 13);
  assert.equal(longestWord('Nord-Süd-Übersicht'), 9);
  assert.equal(longestWord(''), 0);
});

test('a CSV keeps commas and quotes, and does not run formulas', () => {
  const rows = [['Name', 'Value'], ['Smith, "Al"', -1.5], ['=1+1', 2], ['@home', 3], ['two\nlines', 4]];
  assert.equal(toCsv(rows), `Name,Value\r\n"Smith, ""Al""",-1.5\r\n'=1+1,2\r\n'@home,3\r\n"two\nlines",4`);
});
