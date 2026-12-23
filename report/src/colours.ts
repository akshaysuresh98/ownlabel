/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { brand } from '../brand.config.ts';
import { labels } from '../content/report.ts';
import { slug } from '../lib/format.ts';
import { all, byId, prefersLessMotion } from './dom.ts';

const KEY = `${slug(brand.name)}.theme`;

export function setUpColours() {
  if (brand.themes.length < 2) return;
  const root = document.documentElement;
  const [standard] = brand.themes;
  const options = all<HTMLInputElement>('#colours input[name="theme"]');
  const reset = byId<HTMLButtonElement>('colours-reset');

  const keep = (id: string) => {
    try {
      if (id === standard.id) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, id);
    } catch {
      byId('colours-note').textContent = labels.notSaved;
    }
  };

  const show = (id: string) => {
    const theme = brand.themes.find((one) => one.id === id) ?? standard;
    root.dataset.theme = theme.id;
    for (const option of options) option.checked = option.value === theme.id;
    reset.disabled = theme.id === standard.id;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.sign);
    document.dispatchEvent(new CustomEvent('themechange', { detail: { id: theme.id } }));
    return theme;
  };

  const choose = (id: string) => {
    keep(id);
    const change = () => {
      byId('colours-live').textContent = labels.chosen(show(id).name);
    };
    if (prefersLessMotion() || !document.startViewTransition) change();
    else document.startViewTransition(change);
  };

  for (const option of options) option.addEventListener('change', () => choose(option.value));
  reset.addEventListener('click', () => {
    choose(standard.id);
    options[0].focus();
  });
  show(root.dataset.theme ?? standard.id);
}
