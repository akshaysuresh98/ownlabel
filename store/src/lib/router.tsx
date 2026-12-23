/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type ComponentProps, type MouseEvent, useMemo, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { type Place, parsePlace } from './route';

/** Lets the shop live in a folder, such as example.com/shop/ (set `base` in vite.config.ts). */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

const readAddress = () =>
  (window.location.pathname.slice(BASE.length) || '/') + window.location.search + window.location.hash;

/**
 * How the visitor got here, which decides what should happen to the scroll position:
 * - load: the first page of the visit
 * - page: a link to another page
 * - section: a link to somewhere on the same page
 * - stay: a change to the address only, such as a filter
 * - restore: Back or Forward, which the browser takes care of
 */
export type Arrival = 'load' | 'page' | 'section' | 'stay' | 'restore';

/** Replaced on every visit, so following a link to where you already are still counts. */
let visit: { address: string; arrival: Arrival } = { address: readAddress(), arrival: 'load' };

const listeners = new Set<() => void>();

function arrive(arrival: Arrival) {
  visit = { address: readAddress(), arrival };
  listeners.forEach((listener) => listener());
}

window.addEventListener('popstate', () => arrive('restore'));

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function navigate(to: string, { stay = false } = {}) {
  const from = window.location.pathname;
  window.history[stay ? 'replaceState' : 'pushState'](null, '', BASE + to);
  arrive(stay ? 'stay' : window.location.pathname === from ? 'section' : 'page');
}

/** Navigates inside a view transition where the browser has them, and plainly where it does not. */
export function navigateWithTransition(to: string, options?: { stay?: boolean }): Promise<void> {
  if (!document.startViewTransition || prefersReducedMotion()) {
    navigate(to, options);
    return Promise.resolve();
  }
  const transition = document.startViewTransition(() => flushSync(() => navigate(to, options)));
  return transition.finished.catch(() => undefined);
}

export function usePlace(): Place & { arrival: Arrival } {
  const current = useSyncExternalStore(subscribe, () => visit);
  return useMemo(() => ({ ...parsePlace(current.address), arrival: current.arrival }), [current]);
}

interface LinkProps extends Omit<ComponentProps<'a'>, 'href'> {
  to: string;
  /** Runs in place of the usual navigation, for links with a special transition. */
  onFollow?: (event: MouseEvent<HTMLAnchorElement>) => void;
}

/** A real link: it can be copied, middle-clicked and opened in a new tab. */
export function Link({ to, onFollow, onClick, ...props }: LinkProps) {
  return (
    <a
      {...props}
      href={BASE + to}
      onClick={(event) => {
        onClick?.(event);
        const opensElsewhere = event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        if (event.defaultPrevented || opensElsewhere) return;
        event.preventDefault();
        if (onFollow) onFollow(event);
        else navigate(to);
      }}
    />
  );
}
