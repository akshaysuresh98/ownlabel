/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CSSProperties } from 'react';
import { type Product, fullName } from '../../content/catalog';
import { formatMoney } from '../../lib/format';
import { Pack, boxStyle } from './Pack';
import { ProductLink } from './ProductLink';

interface ShelfProps {
  products: Product[];
  /** Sets the boxes down one by one when the page first loads. */
  isStocking?: boolean;
}

/** Boxes at their true relative sizes, with a price label on the shelf edge under each one. */
export function Shelf({ products, isStocking = false }: ShelfProps) {
  const style = {
    '--total-width': products.reduce((sum, { box }) => sum + box.width, 0),
    '--tallest': Math.max(...products.map(({ box }) => box.height)),
    '--count': products.length,
  } as CSSProperties;

  return (
    <ul className="shelf" style={style} data-stocking={isStocking || undefined}>
      {products.map((product, index) => (
        <li key={product.id} className="bay" style={{ ...boxStyle(product), '--index': index } as CSSProperties}>
          <ProductLink
            product={product}
            className="bay-link"
            aria-label={`${fullName(product)}, ${formatMoney(product.price)}`}
          >
            <span className="bay-box">
              <Pack product={product} />
            </span>
            <span className="shelf-edge">
              <span className="ticket">
                <span className="ticket-kind">{product.kind}</span>
                <span className="ticket-price">{formatMoney(product.price)}</span>
              </span>
            </span>
          </ProductLink>
        </li>
      ))}
    </ul>
  );
}
