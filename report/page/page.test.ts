/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { markets, priorities } from '../content/data.ts';
import { order } from '../content/report.ts';
import { renderPage, sections } from './page.ts';

const page = renderPage();
const found = (pattern: RegExp) => [...page.matchAll(pattern)].map((match) => match[1]);

test('every id is used once, and every link inside the page leads somewhere', () => {
  const ids = found(/\sid="([^"]+)"/g);
  assert.equal(new Set(ids).size, ids.length);
  for (const target of [...found(/href="#([^"]+)"/g), ...found(/popovertarget="([^"]+)"/g), ...found(/aria-labelledby="([^"]+)"/g)]) {
    assert.ok(ids.includes(target), `#${target} is missing`);
  }
});

test('the sections are there, in the order of content/report.ts', () => {
  assert.equal(sections.length, order.length + 1);
  assert.deepEqual(found(/<section class="(?:hero|stop [^"]*)" id="([^"]+)"/g), sections.map(({ id }) => id));
});

test('buttons say whether they are on, and each group starts with one choice', () => {
  for (const state of found(/aria-pressed="([^"]*)"/g)) assert.match(state, /^(true|false)$/);
  const groups = page.split('data-choices="').slice(1).map((group) => group.slice(0, group.indexOf('</div>')));
  assert.ok(groups.length);
  for (const group of groups) assert.equal(group.split('aria-pressed="true"').length - 1, 1, group.slice(0, 20));
});

test('the numbers are in the page itself, also without a script', () => {
  const listed = [...(order.includes('priority') ? priorities.items : []), ...(order.includes('looking') ? markets : [])];
  for (const { name } of listed) assert.ok(page.includes(`>${name}<`), name);
  assert.ok(!/undefined|NaN|\[object/.test(page));
});
