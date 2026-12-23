/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ComponentProps } from 'react';
import type { Product } from '../../content/catalog';
import { links } from '../lib/route';
import { Link, navigateWithTransition } from '../lib/router';

interface ProductLinkProps extends Omit<ComponentProps<'a'>, 'href'> {
  product: Product;
}

/** Opens a product. The box you picked travels to the product page. */
export function ProductLink({ product, ...props }: ProductLinkProps) {
  const to = links.product(product.slug);
  return (
    <Link
      {...props}
      to={to}
      onFollow={({ currentTarget }) => {
        const picked = currentTarget.querySelector<HTMLElement>('.pack') ?? currentTarget.closest<HTMLElement>('.tile');
        // Only one element may carry the name, so the box on the current page gives it up.
        document.querySelector<HTMLElement>('.stage .pack')?.style.setProperty('view-transition-name', 'none');
        picked?.style.setProperty('view-transition-name', 'picked-box');
        void navigateWithTransition(to).then(() => picked?.style.removeProperty('view-transition-name'));
      }}
    />
  );
}
