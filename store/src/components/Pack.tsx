/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CSSProperties } from 'react';
import { brand } from '../../brand.config';
import type { Product } from '../../content/catalog';
import { FOOT_COLOR, ProductArt } from '../art/ProductArt';

/** Colour, proportions and lettering size for one product's box. */
export function boxStyle(product: Product): CSSProperties {
  const longestWord = Math.max(...product.kind.split(' ').map((word) => word.length));
  return {
    '--box': `var(--${product.box.color})`,
    '--on-box': `var(--on-${product.box.color})`,
    '--box-width': product.box.width,
    '--box-height': product.box.height,
    // The longest word just fits across the front of the box.
    '--kind-size': `${Math.min(22, 156 / longestWord)}cqi`,
  } as CSSProperties;
}

/** The front of a box. It scales with its container, from a cart thumbnail to a full page. */
export function Pack({ product }: { product: Product }) {
  const footColor = product.photo ? undefined : FOOT_COLOR[product.art];
  return (
    <span className="pack" style={boxStyle(product)} aria-hidden="true">
      <span className="pack-kind">{product.kind}</span>
      <span className="pack-art">
        {product.photo ? <img src={product.photo.src} alt="" /> : <ProductArt name={product.art} boxed />}
      </span>
      <span className="pack-foot" style={footColor && { color: `var(--on-${footColor})` }}>
        <span className="pack-brand">{brand.name}</span>
        <span className="pack-model">{product.name}</span>
      </span>
    </span>
  );
}
