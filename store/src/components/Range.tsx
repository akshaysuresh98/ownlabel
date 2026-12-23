/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import type { CSSProperties } from 'react';
import { CATEGORIES, PRODUCTS, type Product, fullName } from '../../content/catalog';
import { ProductArt } from '../art/ProductArt';
import { formatMoney } from '../../lib/format';
import { links } from '../lib/route';
import { Link, navigateWithTransition } from '../lib/router';
import { boxStyle } from './Pack';
import { ProductLink } from './ProductLink';

interface RangeProps {
  /** The filter from the address, so a filtered page can be shared. */
  category: string | null;
  onAdd: (product: Product) => void;
}

export function Range({ category, onAdd }: RangeProps) {
  const active = CATEGORIES.find((name) => name === category) ?? null;
  const products = active ? PRODUCTS.filter((product) => product.category === active) : PRODUCTS;

  const applyFilter = (next: string | null) => {
    // While this class is on, each tile slides to its new place.
    document.documentElement.classList.add('is-sorting');
    void navigateWithTransition(links.category(next), { stay: true }).then(() =>
      document.documentElement.classList.remove('is-sorting'),
    );
  };

  return (
    <section id="products" className="range" aria-labelledby="products-title">
      <div className="range-head">
        <h2 id="products-title" tabIndex={-1}>
          The range
        </h2>
        <nav className="filter" aria-label="Filter the range">
          {[null, ...CATEGORIES].map((name) => (
            <Link
              key={name ?? 'all'}
              to={links.category(name)}
              aria-current={name === active ? 'true' : undefined}
              onFollow={() => applyFilter(name)}
            >
              {name ?? 'All'}
            </Link>
          ))}
        </nav>
        <p className="visually-hidden" role="status">
          {`${products.length} of ${PRODUCTS.length} products shown`}
        </p>
      </div>

      <ul className="tiles">
        {products.map((product) => (
          <Tile key={product.id} product={product} onAdd={onAdd} />
        ))}
      </ul>
    </section>
  );
}

function Tile({ product, onAdd }: { product: Product; onAdd: (product: Product) => void }) {
  const style = { ...boxStyle(product), '--tile-name': `tile-${product.id}` } as CSSProperties;
  return (
    <li className="tile" style={style} data-photo={product.photo ? '' : undefined}>
      <div className="tile-art">
        {product.photo ? (
          <img src={product.photo.src} alt={product.photo.alt} loading="lazy" />
        ) : (
          <ProductArt name={product.art} />
        )}
      </div>
      <div className="tile-text">
        <h3>
          <ProductLink product={product} className="tile-link">
            {fullName(product)}
          </ProductLink>
        </h3>
        <p>{product.description}</p>
      </div>
      <div className="tile-foot">
        <span className="tile-price">{formatMoney(product.price)}</span>
        {product.sizes ? (
          <ProductLink product={product} className="button button-on-box" aria-label={`Choose a size for ${fullName(product)}`}>
            Choose a size
          </ProductLink>
        ) : (
          <button
            type="button"
            className="button button-on-box"
            aria-label={`Add to cart: ${fullName(product)}`}
            onClick={() => onAdd(product)}
          >
            Add to cart
          </button>
        )}
      </div>
    </li>
  );
}
