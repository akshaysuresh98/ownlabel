/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

type Attributes = Record<string, string | number | null | undefined>;

function fill(node: Element, attributes: Attributes, children: (Node | string)[]) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== null && value !== undefined) node.setAttribute(name, String(value));
  }
  node.append(...children);
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  fill(node, attributes, children);
  return node;
}

export function draw<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: (Node | string)[]
): SVGElementTagNameMap[K] {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  fill(node, attributes, children);
  return node;
}

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`The page has no #${id}`);
  return node as T;
}

export const all = <T extends Element = HTMLElement>(selector: string, inside: ParentNode = document): T[] => [
  ...inside.querySelectorAll<T>(selector),
];

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
export const prefersLessMotion = (): boolean => motion.matches;

/** Calls `redraw` with the width of the element, now and whenever it changes, and with `onPaper` for printing. */
export function onWidth(node: Element, redraw: (width: number) => void, onPaper = 604) {
  let width = 0;
  const check = () => {
    const next = Math.round(node.clientWidth);
    if (next && next !== width) redraw((width = next));
  };
  check();
  new ResizeObserver(() => requestAnimationFrame(check)).observe(node);
  addEventListener('beforeprint', () => redraw((width = onPaper)));
  addEventListener('afterprint', check);
}

/** Buttons of which one is chosen. The buttons themselves are in the page. */
export function onChoice(name: string, choose: (value: string) => void): (value: string) => void {
  const buttons = all<HTMLButtonElement>(`[data-choices="${name}"] .choice`);
  const pick = (value: string) => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.value === value));
    choose(value);
  };
  for (const button of buttons) button.addEventListener('click', () => pick(button.value));
  return pick;
}

/** Buttons that switch their part on and off. The last one that is on stays on. */
export function onToggles(group: Element, change: (on: Set<string>) => void) {
  const buttons = all<HTMLButtonElement>('.choice', group);
  const on = new Set(buttons.map((button) => button.value));
  for (const button of buttons) {
    button.addEventListener('click', () => {
      if (on.has(button.value) && on.size === 1) return;
      if (!on.delete(button.value)) on.add(button.value);
      button.setAttribute('aria-pressed', String(on.has(button.value)));
      change(on);
    });
  }
}
