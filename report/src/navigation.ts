/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { brand } from '../brand.config.ts';
import { labels } from '../content/report.ts';
import { slug } from '../lib/format.ts';
import { all, byId, prefersLessMotion } from './dom.ts';

const SHORTCUTS_KEY = `${slug(brand.name)}.shortcuts`;

/** The numbers in the bar, the directory, the buttons for the next section, and the keys. */
export function setUpNavigation() {
  const stops = all('[data-stop]');
  const links = all<HTMLAnchorElement>('.bar-stops a');
  const entries = all<HTMLAnchorElement>('.directory a');
  const position = document.querySelector('[data-position]')!;
  const currentName = document.querySelector('[data-current]')!;
  const names = links.map((link) => link.dataset.name!);
  let current = 0;

  const arriveAt = (index: number) => {
    current = index;
    for (const list of [links, entries]) {
      list.forEach((link, i) => (i === index ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current')));
    }
    position.textContent = labels.position(String(index + 1), String(stops.length));
    currentName.textContent = names[index];
    byId<HTMLButtonElement>('previous').disabled = index === 0;
    byId<HTMLButtonElement>('next').disabled = index === stops.length - 1;
  };

  const goTo = (index: number) => {
    const stop = stops[Math.max(0, Math.min(index, stops.length - 1))];
    stop.scrollIntoView({ behavior: prefersLessMotion() ? 'auto' : 'smooth' });
    stop.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
  };

  // Pointing at a number shows its name.
  links.forEach((link, i) => {
    const show = () => (currentName.textContent = names[i]);
    const back = () => (currentName.textContent = names[current]);
    link.addEventListener('pointerenter', show);
    link.addEventListener('pointerleave', back);
    link.addEventListener('focus', show);
    link.addEventListener('blur', back);
  });

  byId('previous').addEventListener('click', () => goTo(current - 1));
  byId('next').addEventListener('click', () => goTo(current + 1));
  for (const entry of entries) entry.addEventListener('click', () => byId('directory').hidePopover());

  const progress = document.querySelector<HTMLElement>('[data-progress]')!;
  let waiting = false;
  const follow = () => {
    waiting = false;
    const length = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${length > 0 ? Math.min(1, scrollY / length) : 0})`;

    // The last section that starts above the middle of the screen is the current one. The address follows it.
    const isAtEnd = scrollY > 0 && scrollY >= length - 1;
    const index = isAtEnd ? stops.length - 1 : stops.findLastIndex((stop) => stop.getBoundingClientRect().top <= innerHeight * 0.45);
    if (index < 0 || index === current) return;
    arriveAt(index);
    history.replaceState(history.state, '', `#${stops[index].id}`);
  };
  const onScroll = () => {
    if (!waiting) requestAnimationFrame(follow);
    waiting = true;
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  arriveAt(0);
  follow();

  setUpKeys((step) => goTo(current + step), (index) => stops[index] && goTo(index));
}

function setUpKeys(move: (step: number) => void, goTo: (index: number) => void) {
  /** People who speak to their computer, or who press keys by accident, can turn the keys off. */
  const option = document.getElementById('shortcuts') as HTMLInputElement | null;
  try {
    if (option) option.checked = localStorage.getItem(SHORTCUTS_KEY) !== 'off';
  } catch {
    // Storage is blocked. The keys stay on.
  }
  option?.addEventListener('change', () => {
    try {
      if (option.checked) localStorage.removeItem(SHORTCUTS_KEY);
      else localStorage.setItem(SHORTCUTS_KEY, 'off');
    } catch {
      // The choice lasts until the page is closed.
    }
  });

  document.addEventListener('keydown', (event) => {
    if (option && !option.checked) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
    const { activeElement } = document;
    if (activeElement?.matches('input, textarea, select, [popover] *') || document.querySelector('[popover]:popover-open')) return;

    const key = event.key.toLowerCase();
    if (key === 'j') move(1);
    else if (key === 'k') move(-1);
    else if (key === 'g') byId('layout-grid').hidden = !byId('layout-grid').hidden;
    else if (/^\d$/.test(key)) goTo(key === '0' ? 9 : Number(key) - 1);
    else return;
    event.preventDefault();
  });
}
