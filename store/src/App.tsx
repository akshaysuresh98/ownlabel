/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { useEffect, useLayoutEffect, useState } from 'react';
import { brand } from '../brand.config';
import { PRODUCTS, type Product, fullName } from '../content/catalog';
import { ARTICLES } from '../content/journal';
import { Assistant } from './components/Assistant';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import type { Place } from './lib/route';
import { prefersReducedMotion, usePlace } from './lib/router';
import { useCart } from './lib/useCart';
import { ArticlePage } from './pages/ArticlePage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { MissingPage } from './pages/MissingPage';
import { ProductPage } from './pages/ProductPage';

export function App() {
  const place = usePlace();
  const cart = useCart();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);

  const add = (product: Product, size: string | null = null) => {
    cart.add(product.id, size);
    setIsCartOpen(true);
  };

  const { title, page } = pageFor(place, { cart, add });
  usePageChange(place, title);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header
        cartCount={cart.count}
        onOpenCart={() => setIsCartOpen(true)}
        isChatOpen={isChatOpen}
        onToggleChat={() => setIsChatOpen((open) => !open)}
      />
      {brand.assistant.enabled && <Assistant isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />}
      <main id="main" tabIndex={-1}>
        {page}
      </main>
      {place.route.page !== 'checkout' && <Footer />}
      <CartDrawer isOpen={isCartOpen} cart={cart} onClose={() => setIsCartOpen(false)} />
    </>
  );
}

interface PageProps {
  cart: ReturnType<typeof useCart>;
  add: (product: Product, size?: string | null) => void;
}

function pageFor({ route, category }: Place, { cart, add }: PageProps) {
  switch (route.page) {
    case 'home':
      return { title: `${brand.name}: ${brand.hero.title}`, page: <HomePage category={category} onAdd={add} /> };
    case 'checkout':
      return { title: `Checkout, ${brand.name}`, page: <CheckoutPage cart={cart} /> };
    case 'product': {
      const product = PRODUCTS.find(({ slug }) => slug === route.slug);
      if (!product) break;
      return {
        title: `${fullName(product)}, ${brand.name}`,
        page: <ProductPage key={product.id} product={product} onAdd={add} />,
      };
    }
    case 'article': {
      const article = ARTICLES.find(({ slug }) => slug === route.slug);
      if (!article) break;
      return { title: `${article.title}, ${brand.name}`, page: <ArticlePage key={article.slug} article={article} /> };
    }
  }
  return { title: `Page not found, ${brand.name}`, page: <MissingPage /> };
}

/** Does what a browser does on a normal page load: sets the title, scrolls and moves focus. */
function usePageChange(place: ReturnType<typeof usePlace>, title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);

  useLayoutEffect(() => {
    const { arrival, section } = place;
    if (arrival === 'restore' || arrival === 'stay') return;

    const target = section ? document.getElementById(section) : null;
    const behavior = arrival === 'section' && !prefersReducedMotion() ? 'smooth' : 'instant';
    if (target) target.scrollIntoView({ behavior });
    else if (arrival !== 'load') window.scrollTo({ top: 0, behavior });

    if (arrival === 'load') return;
    // Headings that can take focus carry tabIndex={-1}.
    const heading = (target ?? document.getElementById('main'))?.querySelector<HTMLElement>('[tabindex="-1"]');
    heading?.focus({ preventScroll: true });
  }, [place]);
}
