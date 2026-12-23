/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Route =
  | { page: 'home' }
  | { page: 'product'; slug: string }
  | { page: 'article'; slug: string }
  | { page: 'checkout' }
  | { page: 'missing' };

export interface Place {
  route: Route;
  /** The product filter, from ?category=. */
  category: string | null;
  /** The section to scroll to, without the #. */
  section: string;
}

/** Reads an address such as "/products/harmony" or "/?category=Home#products". */
export function parsePlace(address: string): Place {
  const { pathname, searchParams, hash } = new URL(address, 'http://store.local');
  const [first, second, ...rest] = pathname.split('/').filter(Boolean).map(decodeURIComponent);
  let route: Route = { page: 'missing' };
  if (!first) route = { page: 'home' };
  else if (rest.length === 0 && second && first === 'products') route = { page: 'product', slug: second };
  else if (rest.length === 0 && second && first === 'journal') route = { page: 'article', slug: second };
  else if (!second && first === 'checkout') route = { page: 'checkout' };
  return { route, category: searchParams.get('category'), section: decodeURIComponent(hash.slice(1)) };
}

export const links = {
  home: '/',
  range: '/#products',
  about: '/#about',
  journal: '/#journal',
  checkout: '/checkout',
  category: (category: string | null) =>
    category ? `/?category=${encodeURIComponent(category)}#products` : '/#products',
  product: (slug: string) => `/products/${encodeURIComponent(slug)}`,
  article: (slug: string) => `/journal/${encodeURIComponent(slug)}`,
};
