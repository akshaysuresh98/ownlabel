/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version, whose footer read
 * "Created by @chanelluuh". That notice is kept here as the licence asks.
 */

import { type FormEvent, useState } from 'react';
import { brand } from '../../brand.config';
import { CATEGORIES } from '../../content/catalog';
import { links } from '../lib/route';
import { Link } from '../lib/router';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-grid">
        <nav aria-label="Shop">
          <h2>Shop</h2>
          <ul>
            <li>
              <Link to={links.category(null)}>Everything</Link>
            </li>
            {CATEGORIES.map((category) => (
              <li key={category}>
                <Link to={links.category(category)}>{category}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Company">
          <h2>Company</h2>
          <ul>
            <li>
              <Link to={links.about}>Our story</Link>
            </li>
            <li>
              <Link to={links.journal}>Journal</Link>
            </li>
          </ul>
        </nav>
        <Newsletter />
      </div>
      <p className="footer-name" translate="no">
        {brand.name}
      </p>
    </footer>
  );
}

type SignUp = 'idle' | 'sending' | 'done' | 'demo' | 'invalid' | 'failed';

const MESSAGES: Record<SignUp, string> = {
  idle: '',
  sending: 'Sending…',
  done: 'You are on the list.',
  demo: 'This form is a demo, so your address was not sent or saved.',
  invalid: 'Enter an email address, like name@example.com.',
  failed: 'That did not go through. Check your connection and try again.',
};

function Newsletter() {
  const { title, text, endpoint } = brand.newsletter;
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<SignUp>('idle');

  const signUp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const field = event.currentTarget.elements.namedItem('email') as HTMLInputElement;
    if (!email.trim() || !field.validity.valid) {
      setStatus('invalid');
      field.focus();
      return;
    }
    if (!endpoint) {
      setStatus('demo');
      return;
    }
    setStatus('sending');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!response.ok) throw new Error(`Sign-up failed with status ${response.status}`);
      setStatus('done');
      setEmail('');
    } catch (error) {
      console.error(error);
      setStatus('failed');
    }
  };

  return (
    <form className="newsletter" onSubmit={signUp} noValidate>
      <h2>{title}</h2>
      <p>{text}</p>
      <label htmlFor="newsletter-email">Email address</label>
      <div className="field-row">
        <input
          id="newsletter-email"
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
          value={email}
          aria-invalid={status === 'invalid' || undefined}
          aria-describedby="newsletter-status"
          onChange={(event) => {
            setEmail(event.target.value);
            if (status !== 'sending') setStatus('idle');
          }}
        />
        <button type="submit" className="button button-paper" disabled={status === 'sending'}>
          Sign up
        </button>
      </div>
      <p id="newsletter-status" className="form-status" role="status">
        {MESSAGES[status]}
      </p>
    </form>
  );
}
