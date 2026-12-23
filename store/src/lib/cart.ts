/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Product } from '../../content/catalog';

export interface CartLine {
  productId: string;
  size: string | null;
  quantity: number;
}

export const MAX_QUANTITY = 20;

const sameLine = (a: Pick<CartLine, 'productId' | 'size'>, b: Pick<CartLine, 'productId' | 'size'>) =>
  a.productId === b.productId && a.size === b.size;

/** Adding something that is already in the cart raises its quantity. */
export function addToCart(lines: CartLine[], productId: string, size: string | null): CartLine[] {
  const item = { productId, size };
  if (!lines.some((line) => sameLine(line, item))) return [...lines, { ...item, quantity: 1 }];
  return lines.map((line) =>
    sameLine(line, item) ? { ...line, quantity: Math.min(line.quantity + 1, MAX_QUANTITY) } : line,
  );
}

/** A quantity of zero takes the line out. */
export function setQuantity(lines: CartLine[], target: CartLine, quantity: number): CartLine[] {
  if (quantity < 1) return lines.filter((line) => !sameLine(line, target));
  return lines.map((line) =>
    sameLine(line, target) ? { ...line, quantity: Math.min(quantity, MAX_QUANTITY) } : line,
  );
}

export const countItems = (lines: CartLine[]) => lines.reduce((sum, line) => sum + line.quantity, 0);

export function subtotal(lines: CartLine[], products: Product[]): number {
  return lines.reduce((sum, line) => {
    const product = products.find(({ id }) => id === line.productId);
    return sum + (product?.price ?? 0) * line.quantity;
  }, 0);
}

/** Reads a saved cart, leaving out anything the shop no longer sells. */
export function restoreCart(saved: string | null, products: Product[]): CartLine[] {
  if (!saved) return [];
  try {
    const lines: unknown = JSON.parse(saved);
    if (!Array.isArray(lines)) return [];
    return lines.flatMap((line) => {
      const product = products.find(({ id }) => id === line?.productId);
      const quantity = Math.floor(Number(line?.quantity));
      const size = line?.size ?? null;
      const sizeIsValid = product?.sizes ? product.sizes.includes(size) : size === null;
      if (!product || !sizeIsValid || !(quantity >= 1)) return [];
      return [{ productId: product.id, size, quantity: Math.min(quantity, MAX_QUANTITY) }];
    });
  } catch {
    return [];
  }
}
