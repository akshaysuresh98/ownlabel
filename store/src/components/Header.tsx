/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { useEffect, useRef, useState } from 'react';
import { brand } from '../../brand.config';
import { links } from '../lib/route';
import { Link } from '../lib/router';

const SECTIONS = [
  { label: 'Shop', to: links.range },
  { label: 'About', to: links.about },
  { label: 'Journal', to: links.journal },
];

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
  isChatOpen: boolean;
  onToggleChat: () => void;
}

export function Header({ cartCount, onOpenCart, isChatOpen, onToggleChat }: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsMenuOpen(false);
      menuButton.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <header className="header" data-scrolled={isScrolled || isMenuOpen || undefined}>
      <div className="header-bar">
        <Link to={links.home} className="mark" onClick={closeMenu} translate="no">
          {brand.logo ? (
            <img src={brand.logo.src} width={brand.logo.width} height={brand.logo.height} alt={brand.name} />
          ) : (
            brand.name
          )}
        </Link>

        <nav id="site-menu" className="menu" aria-label="Main" data-open={isMenuOpen || undefined}>
          {SECTIONS.map(({ label, to }) => (
            <Link key={label} to={to} onClick={closeMenu}>
              {label}
            </Link>
          ))}
        </nav>

        {brand.assistant.enabled && (
          <button
            type="button"
            className="header-button"
            aria-haspopup="dialog"
            aria-expanded={isChatOpen}
            onClick={() => {
              closeMenu();
              onToggleChat();
            }}
          >
            Ask<span className="wide-only"> a question</span>
          </button>
        )}

        <button type="button" className="header-button" onClick={onOpenCart} aria-haspopup="dialog">
          Cart <span className="count">{cartCount}</span>
        </button>

        <button
          ref={menuButton}
          type="button"
          className="header-button menu-button"
          aria-expanded={isMenuOpen}
          aria-controls="site-menu"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          {isMenuOpen ? 'Close' : 'Menu'}
        </button>
      </div>
    </header>
  );
}
