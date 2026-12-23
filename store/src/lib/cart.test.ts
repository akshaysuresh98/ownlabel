/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRODUCTS, type Product } from '../../content/catalog';
import { MAX_QUANTITY, addToCart, countItems, restoreCart, setQuantity, subtotal } from './cart';

// Made up here, so that these tests pass whatever the shop sells.
const plain: Product = { ...PRODUCTS[0], id: 'plain', sizes: undefined };
const sized: Product = { ...PRODUCTS[0], id: 'sized', sizes: ['S', 'M', 'L'] };
const products = [plain, sized];

test('adding the same product twice raises its quantity', () => {
  const lines = addToCart(addToCart([], plain.id, null), plain.id, null);
  assert.deepEqual(lines, [{ productId: plain.id, size: null, quantity: 2 }]);
});

test('two sizes of one product are two lines', () => {
  const lines = addToCart(addToCart([], sized.id, 'S'), sized.id, 'M');
  assert.equal(lines.length, 2);
  assert.equal(countItems(lines), 2);
});

test('the subtotal counts quantities', () => {
  let lines = addToCart([], plain.id, null);
  lines = setQuantity(lines, lines[0], 3);
  assert.equal(subtotal(lines, products), plain.price * 3);
});

test('setting a quantity to zero removes only that line', () => {
  const lines = addToCart(addToCart([], sized.id, 'S'), sized.id, 'M');
  assert.deepEqual(setQuantity(lines, lines[0], 0).map((line) => line.size), ['M']);
});

test('quantities stop at the limit', () => {
  const lines = addToCart([], plain.id, null);
  assert.equal(setQuantity(lines, lines[0], 999)[0].quantity, MAX_QUANTITY);
});

test('a saved cart survives a reload', () => {
  const lines = addToCart(addToCart([], plain.id, null), sized.id, 'L');
  assert.deepEqual(restoreCart(JSON.stringify(lines), products), lines);
});

test('a damaged or outdated saved cart is cleaned, not trusted', () => {
  assert.deepEqual(restoreCart(null, products), []);
  assert.deepEqual(restoreCart('{oops', products), []);
  assert.deepEqual(restoreCart('{"a":1}', products), []);
  const saved = JSON.stringify([
    { productId: 'gone', size: null, quantity: 1 },
    { productId: sized.id, size: 'XXL', quantity: 1 },
    { productId: plain.id, size: null, quantity: -4 },
    null,
    { productId: plain.id, size: null, quantity: 2 },
  ]);
  assert.deepEqual(restoreCart(saved, products), [{ productId: plain.id, size: null, quantity: 2 }]);
});
