/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Every chart is one stop for the Tab key. Inside it, the arrow keys move from
 * mark to mark, and each mark says its numbers in a tooltip and to screen readers.
 */

import { all, byId } from './dom.ts';

const MARK = '[data-tip]';
/** The bar at the top of the page covers this much. */
const TOP = 64;

/** Gives a drawn mark its words, the same way as says() does in the page's HTML. */
export function describe(mark: Element, title: string, value: string, note = '') {
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', `${title}: ${value}${note && `, ${note.replaceAll('\n', ', ')}`}`);
  mark.setAttribute('data-tip', title);
  mark.setAttribute('data-tip-value', value);
  mark.setAttribute('data-tip-note', note);
}

/** Makes the first mark in a chart the one that Tab goes to. Call it after redrawing. */
export function resetMarks(chart: Element, first?: Element) {
  const marks = all<HTMLElement>(MARK, chart);
  const start = first ?? marks.find((mark) => mark.tabIndex === 0) ?? marks[0];
  for (const mark of marks) mark.setAttribute('tabindex', mark === start ? '0' : '-1');
}

const middle = (mark: Element) => {
  const { left, top, width, height } = mark.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};

/** The nearest mark in a direction, or null at the edge of the chart. */
function neighbour(from: Element, marks: Element[], [right, down]: [number, number]): Element | null {
  const start = middle(from);
  let nearest: Element | null = null;
  let shortest = Infinity;
  for (const mark of marks) {
    const { x, y } = middle(mark);
    const ahead = (x - start.x) * right + (y - start.y) * down;
    const aside = Math.abs((x - start.x) * down) + Math.abs((y - start.y) * right);
    if (mark === from || ahead < 1) continue;
    const distance = ahead + aside * 2;
    if (distance < shortest) [nearest, shortest] = [mark, distance];
  }
  return nearest;
}

const DIRECTIONS: Record<string, [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
};

function moveInside(event: KeyboardEvent) {
  const mark = (event.target as Element).closest(MARK);
  const chart = mark?.closest('[data-marks]');
  if (!mark || !chart || event.metaKey || event.ctrlKey || event.altKey) return;

  const marks = all<HTMLElement>(MARK, chart).filter((one) => one.getClientRects().length > 0 && !one.closest('[data-off]'));
  const row = marks.filter((one) => Math.abs(middle(one).y - middle(mark).y) < 4);
  const line = row.length > 1 ? row : marks;
  const target = event.key === 'Home' ? line[0] : event.key === 'End' ? line[line.length - 1] : null;
  const next = DIRECTIONS[event.key] ? neighbour(mark, marks, DIRECTIONS[event.key]) : target;
  if (!DIRECTIONS[event.key] && !target) return;

  event.preventDefault();
  if (!next) return;
  resetMarks(chart, next);
  (next as HTMLElement).focus();
}

/** The tooltip follows the mouse. For touch and the keyboard it stands above its mark. */
export function setUpMarks() {
  const tip = byId('tip');
  const [title, value, note] = [...tip.children] as HTMLElement[];
  let current: Element | null = null;

  const hide = () => {
    current?.removeAttribute('data-here');
    current = null;
    tip.hidden = true;
  };

  const show = (mark: Element, pointer?: { x: number; y: number }) => {
    if (mark !== current) {
      current?.removeAttribute('data-here');
      current = mark;
      mark.setAttribute('data-here', '');
      title.textContent = mark.getAttribute('data-tip');
      value.textContent = mark.getAttribute('data-tip-value');
      note.textContent = mark.getAttribute('data-tip-note');
      note.hidden = !note.textContent;
      tip.hidden = false;
    }
    const { width, height } = tip.getBoundingClientRect();
    const box = mark.getBoundingClientRect();
    let x = pointer ? pointer.x + 16 : box.left + box.width / 2 - width / 2;
    let y = pointer ? pointer.y + 18 : box.top - height - 12;
    if (pointer && x + width > innerWidth - 12) x = pointer.x - width - 16;
    if (pointer && y + height > innerHeight - 12) y = pointer.y - height - 16;
    if (!pointer && y < TOP) y = Math.min(box.bottom + 12, innerHeight - height - 12);
    x = Math.max(12, Math.min(x, innerWidth - width - 12));
    tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(TOP, y))}px)`;
  };

  const markAt = (event: Event) => (event.target as Element).closest?.(MARK) ?? null;

  document.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const mark = markAt(event);
    if (mark) show(mark, { x: event.clientX, y: event.clientY });
    else if (current && !current.matches(':focus-visible')) hide();
  });
  document.addEventListener('pointerdown', (event) => {
    const mark = markAt(event);
    if (!mark) hide();
    else if (event.pointerType === 'touch') show(mark);
  });
  document.addEventListener('focusin', (event) => {
    const mark = markAt(event);
    if (mark?.matches(':focus-visible')) show(mark);
    else if (!mark) hide();
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('scroll', () => current && !current.matches(':focus-visible') && hide(), { passive: true });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hide();
    moveInside(event);
  });

  for (const chart of all('[data-marks]')) resetMarks(chart);
}
