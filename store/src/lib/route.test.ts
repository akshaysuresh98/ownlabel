/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { links, parsePlace } from './route';

test('every link the shop builds leads to the page it names', () => {
  assert.deepEqual(parsePlace(links.home).route, { page: 'home' });
  assert.deepEqual(parsePlace(links.checkout).route, { page: 'checkout' });
  assert.deepEqual(parsePlace(links.product('air purifier')).route, { page: 'product', slug: 'air purifier' });
  assert.deepEqual(parsePlace(links.article('living-with-less')).route, { page: 'article', slug: 'living-with-less' });
});

test('the filter and the section come from the address', () => {
  assert.deepEqual(parsePlace(links.category('Home')), {
    route: { page: 'home' },
    category: 'Home',
    section: 'products',
  });
  assert.equal(parsePlace(links.category(null)).category, null);
  assert.equal(parsePlace(links.about).section, 'about');
});

test('unknown addresses are missing pages, not the home page', () => {
  for (const address of ['/nope', '/products', '/products/a/b', '/checkout/extra']) {
    assert.deepEqual(parsePlace(address).route, { page: 'missing' }, address);
  }
});
