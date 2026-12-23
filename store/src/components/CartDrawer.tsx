/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { type MouseEvent, type ReactNode, useEffect, useRef } from 'react';
import { PRODUCTS, fullName } from '../../content/catalog';
import { type CartLine, MAX_QUANTITY } from '../lib/cart';
import { formatMoney } from '../../lib/format';
import { links } from '../lib/route';
import { Link } from '../lib/router';
import type { Cart } from '../lib/useCart';
import { Pack } from './Pack';

interface CartDrawerProps {
  isOpen: boolean;
  cart: Cart;
  onClose: () => void;
}

export function CartDrawer({ isOpen, cart, onClose }: CartDrawerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // A native modal dialog keeps focus inside, closes on Escape and hands focus back.
  useEffect(() => {
    if (!dialog.current) return;
    if (isOpen && !dialog.current.open) {
      dialog.current.showModal();
      heading.current?.focus();
    }
    if (!isOpen && dialog.current.open) dialog.current.close();
  }, [isOpen]);

  const closeFromBackdrop = (event: MouseEvent) => {
    if (event.target === dialog.current) onClose();
  };

  return (
    <dialog ref={dialog} className="drawer" aria-labelledby="cart-title" onClose={onClose} onClick={closeFromBackdrop}>
      <div className="drawer-inner">
        <div className="drawer-head">
          <h2 id="cart-title" ref={heading} tabIndex={-1}>
            Cart
          </h2>
          <button type="button" className="text-button" onClick={onClose}>
            Close
          </button>
        </div>

        {cart.lines.length === 0 ? (
          <div className="drawer-empty">
            <p>Nothing in here yet.</p>
            <Link to={links.range} className="button" onClick={onClose}>
              See the range
            </Link>
          </div>
        ) : (
          <>
            <ul className="lines">
              {cart.lines.map((line) => (
                <CartRow key={`${line.productId}-${line.size}`} line={line}>
                  <Quantity line={line} onChange={(quantity) => cart.setQuantity(line, quantity)} />
                </CartRow>
              ))}
            </ul>
            <div className="drawer-foot">
              <p className="total">
                <span>Subtotal</span>
                <span role="status">{formatMoney(cart.subtotal)}</span>
              </p>
              <p className="note">Shipping and taxes are worked out at checkout.</p>
              <Link to={links.checkout} className="button button-wide" onClick={onClose}>
                Go to checkout
              </Link>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

/** One product in the cart. Also used for the order summary at checkout. */
export function CartRow({ line, children }: { line: CartLine; children?: ReactNode }) {
  const product = PRODUCTS.find(({ id }) => id === line.productId);
  if (!product) return null;
  return (
    <li className="line">
      <span className="line-box">
        <Pack product={product} />
      </span>
      <div className="line-text">
        <p className="line-name">{fullName(product)}</p>
        {line.size && <p>Size {line.size}</p>}
        {children ?? <p>Quantity {line.quantity}</p>}
      </div>
      <p className="line-price">{formatMoney(product.price * line.quantity)}</p>
    </li>
  );
}

function Quantity({ line, onChange }: { line: CartLine; onChange: (quantity: number) => void }) {
  const product = PRODUCTS.find(({ id }) => id === line.productId)!;
  const name = fullName(product) + (line.size ? `, size ${line.size}` : '');
  return (
    <div className="line-actions">
      <div className="stepper" role="group" aria-label={`Quantity of ${name}`}>
        <button
          type="button"
          aria-label="One less"
          disabled={line.quantity <= 1}
          onClick={() => onChange(line.quantity - 1)}
        >
          −
        </button>
        <span aria-live="polite">{line.quantity}</span>
        <button
          type="button"
          aria-label="One more"
          disabled={line.quantity >= MAX_QUANTITY}
          onClick={() => onChange(line.quantity + 1)}
        >
          +
        </button>
      </div>
      <button type="button" className="text-button" aria-label={`Remove ${name}`} onClick={() => onChange(0)}>
        Remove
      </button>
    </div>
  );
}
