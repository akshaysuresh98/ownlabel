/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { PRODUCTS } from '../../content/catalog';
import * as cart from './cart';

const STORAGE_KEY = 'store.cart.v1';

function readSaved(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // Storage can be blocked. The cart then lasts until the page is closed.
  }
}

export function useCart() {
  const [lines, setLines] = useState(() => cart.restoreCart(readSaved(), PRODUCTS));

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // See readSaved.
    }
  }, [lines]);

  return useMemo(
    () => ({
      lines,
      count: cart.countItems(lines),
      subtotal: cart.subtotal(lines, PRODUCTS),
      add: (productId: string, size: string | null = null) =>
        setLines((current) => cart.addToCart(current, productId, size)),
      setQuantity: (line: cart.CartLine, quantity: number) =>
        setLines((current) => cart.setQuantity(current, line, quantity)),
    }),
    [lines],
  );
}

export type Cart = ReturnType<typeof useCart>;
