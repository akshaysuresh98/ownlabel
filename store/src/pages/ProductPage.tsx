/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { useState } from 'react';
import { brand } from '../../brand.config';
import { PRODUCTS, type Product, fullName } from '../../content/catalog';
import { Pack, boxStyle } from '../components/Pack';
import { Shelf } from '../components/Shelf';
import { formatMoney } from '../../lib/format';
import { links } from '../lib/route';
import { Link } from '../lib/router';

interface ProductPageProps {
  product: Product;
  onAdd: (product: Product, size: string | null) => void;
}

export function ProductPage({ product, onAdd }: ProductPageProps) {
  const [size, setSize] = useState<string | null>(null);
  const [needsSize, setNeedsSize] = useState(false);

  const add = () => {
    if (product.sizes && !size) {
      setNeedsSize(true);
      document.querySelector<HTMLInputElement>('.sizes input')?.focus();
      return;
    }
    onAdd(product, size);
  };

  return (
    <>
      <div className="product" style={boxStyle(product)}>
        <Stage product={product} />

        <div className="product-text">
          <Link to={links.range} className="back-link">
            Back to the range
          </Link>
          <h1 tabIndex={-1}>{fullName(product)}</h1>
          <p className="product-tagline">{product.tagline}</p>
          <p className="product-price">{formatMoney(product.price)}</p>
          <p>{product.longDescription}</p>

          {product.sizes && (
            <fieldset className="sizes" aria-describedby={needsSize ? 'size-error' : undefined}>
              <legend>Size</legend>
              <div className="size-options">
                {product.sizes.map((option) => (
                  <label key={option}>
                    <input
                      type="radio"
                      name="size"
                      value={option}
                      checked={size === option}
                      onChange={() => {
                        setSize(option);
                        setNeedsSize(false);
                      }}
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
              <p id="size-error" className="form-status" role="status">
                {needsSize ? 'Choose a size first.' : ''}
              </p>
            </fieldset>
          )}

          <button type="button" className="button button-wide" onClick={add}>
            Add to cart
          </button>

          <ul className="features">
            {product.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </div>
      </div>

      <section className="also" aria-labelledby="also-title">
        <h2 id="also-title">Also on the shelf</h2>
        <Shelf products={PRODUCTS.filter(({ id }) => id !== product.id)} />
      </section>
    </>
  );
}

/** The box itself. You can turn it around, as you would in a shop. */
function Stage({ product }: { product: Product }) {
  const [isTurned, setIsTurned] = useState(false);
  const { inTheBox, madeOf, directions } = product.back;
  return (
    <div className="stage">
      <div className="turntable" data-turned={isTurned || undefined}>
        <div className="face" inert={isTurned}>
          <Pack product={product} />
        </div>
        <div className="face face-back" inert={!isTurned}>
          <div>
            <h2>In the box</h2>
            <ul>
              {inTheBox.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2>Made of</h2>
            <p>{madeOf}</p>
          </div>
          <div>
            <h2>Directions</h2>
            <p>{directions}</p>
          </div>
          <p className="face-brand" translate="no">
            {brand.name}
          </p>
        </div>
      </div>
      <button type="button" className="button button-paper turn-button" onClick={() => setIsTurned((turned) => !turned)}>
        {isTurned ? 'Show the front' : 'Turn the box around'}
      </button>
    </div>
  );
}
