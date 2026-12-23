/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import type { ComponentProps } from 'react';
import { brand } from '../../brand.config';
import { CartRow } from '../components/CartDrawer';
import { formatMoney } from '../../lib/format';
import { links } from '../lib/route';
import { Link } from '../lib/router';
import type { Cart } from '../lib/useCart';

/**
 * A finished layout for a payment provider to plug into. The fields are switched
 * off, so a demo can never collect anyone's details.
 */
export function CheckoutPage({ cart }: { cart: Cart }) {
  const total = formatMoney(cart.subtotal);
  return (
    <div className="checkout">
      <div className="checkout-form">
        <Link to={links.range} className="back-link">
          Back to the range
        </Link>
        <h1 tabIndex={-1}>Checkout</h1>
        <p className="notice" id="checkout-note">
          {brand.checkoutNote}
        </p>

        <fieldset disabled aria-describedby="checkout-note">
          <legend>Contact</legend>
          <Field label="Email address" type="email" autoComplete="email" />
          <label className="check">
            <input type="checkbox" /> Email me about new products
          </label>
        </fieldset>

        <fieldset disabled aria-describedby="checkout-note">
          <legend>Delivery address</legend>
          <div className="field-pair">
            <Field label="First name" autoComplete="given-name" />
            <Field label="Last name" autoComplete="family-name" />
          </div>
          <Field label="Address" autoComplete="address-line1" />
          <Field label="Flat, suite or floor (optional)" autoComplete="address-line2" />
          <div className="field-pair">
            <Field label="City" autoComplete="address-level2" />
            <Field label="Postal code" autoComplete="postal-code" />
          </div>
        </fieldset>

        <fieldset disabled aria-describedby="checkout-note">
          <legend>Payment</legend>
          <Field label="Card number" inputMode="numeric" autoComplete="cc-number" />
          <div className="field-pair">
            <Field label="Expiry date (MM/YY)" inputMode="numeric" autoComplete="cc-exp" />
            <Field label="Security code" inputMode="numeric" autoComplete="cc-csc" />
          </div>
        </fieldset>

        <button type="button" className="button button-wide" disabled aria-describedby="checkout-note">
          Pay {total}
        </button>
      </div>

      <section className="summary" aria-labelledby="summary-title">
        <h2 id="summary-title">Your order</h2>
        {cart.lines.length === 0 ? (
          <p>
            Your cart is empty. <Link to={links.range}>See the range</Link>
          </p>
        ) : (
          <ul className="lines">
            {cart.lines.map((line) => (
              <CartRow key={`${line.productId}-${line.size}`} line={line} />
            ))}
          </ul>
        )}
        <dl className="sums">
          <div>
            <dt>Subtotal</dt>
            <dd>{total}</dd>
          </div>
          <div>
            <dt>Shipping</dt>
            <dd>Free</dd>
          </div>
          <div className="sums-total">
            <dt>Total ({brand.currency})</dt>
            <dd>{total}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

function Field({ label, ...input }: { label: string } & ComponentProps<'input'>) {
  return (
    <label className="field">
      {label}
      <input type="text" {...input} />
    </label>
  );
}
