/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { brand } from '../../brand.config';
import { PRODUCTS, type Product } from '../../content/catalog';
import { About } from '../components/About';
import { Journal } from '../components/Journal';
import { Range } from '../components/Range';
import { Shelf } from '../components/Shelf';
import { links } from '../lib/route';
import { Link } from '../lib/router';

interface HomePageProps {
  category: string | null;
  onAdd: (product: Product) => void;
}

export function HomePage({ category, onAdd }: HomePageProps) {
  const { title, text, action } = brand.hero;
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1 tabIndex={-1}>{title}</h1>
          <div className="hero-side">
            <p>{text}</p>
            <Link to={links.range} className="button">
              {action}
            </Link>
          </div>
        </div>
        <Shelf products={PRODUCTS} isStocking />
      </section>
      <Range category={category} onAdd={onAdd} />
      <About />
      <Journal />
    </>
  );
}
