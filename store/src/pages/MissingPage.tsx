/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PRODUCTS } from '../../content/catalog';
import { Shelf } from '../components/Shelf';

export function MissingPage() {
  return (
    <section className="hero">
      <div className="hero-text">
        <h1 tabIndex={-1}>That page is not on the shelf</h1>
        <div className="hero-side">
          <p>The address may have changed. Everything we sell is right here.</p>
        </div>
      </div>
      <Shelf products={PRODUCTS} />
    </section>
  );
}
