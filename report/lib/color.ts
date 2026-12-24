/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

type Three = [number, number, number];

function parseHex(hex: string): Three {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) throw new Error(`"${hex}" is not a colour like #5BC2FF`);
  const digits = match[1].length === 3 ? [...match[1]].map((d) => d + d).join('') : match[1];
  return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16)) as Three;
}

/** Blends two colours the way CSS color-mix(in srgb, …) does. */
export function mix(a: string, b: string, amountOfA: number): string {
  const [from, to] = [parseHex(a), parseHex(b)];
  return (
    '#' +
    from
      .map((channel, i) => Math.round(channel * amountOfA + to[i] * (1 - amountOfA)))
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('')
  );
}

function linear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, from 1 (the same) to 21 (black on white). */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * A quieter tone of a text colour. It keeps only this share of the colour, and takes the
 * rest from the paper. If that is too faint to read on any of the backgrounds, it keeps more.
 */
export function quieter(color: string, paper: string, share: number, backgrounds = [paper], wanted = 4.5): string {
  for (let kept = share; kept < 1; kept += 0.01) {
    const tone = mix(color, paper, kept);
    if (backgrounds.every((background) => contrast(tone, background) >= wanted)) return tone;
  }
  return color;
}

/** Whichever of the candidates is easiest to read on the background. */
export function readableOn(background: string, candidates: string[]): string {
  return candidates.reduce((best, next) => (contrast(next, background) > contrast(best, background) ? next : best));
}

/** The colour in OKLab, where equal steps look equally large. The first number is the lightness. */
function lab(hex: string): Three {
  const [r, g, b] = parseHex(hex).map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** How different two colours look (distance in OKLab, times 100). Under 15 is easy to mix up. */
export function difference(a: string, b: string): number {
  const [from, to] = [lab(a), lab(b)];
  return 100 * Math.hypot(...from.map((value, i) => value - to[i]));
}

/**
 * A scale for a heatmap, from nearly the paper to nearly the ink. The steps are
 * equally far apart in lightness, whatever the two colours are.
 */
export function scale(paper: string, ink: string, steps: number): string[] {
  const lightness = (amountOfInk: number) => lab(mix(ink, paper, amountOfInk))[0];
  const [start, end] = [lightness(0.06), lightness(0.94)];

  return Array.from({ length: steps }, (_, step) => {
    const wanted = start + ((end - start) * step) / (steps - 1);
    let [low, high] = [0, 1];
    for (let i = 0; i < 20; i++) {
      const middle = (low + high) / 2;
      const isBefore = start > end ? lightness(middle) > wanted : lightness(middle) < wanted;
      if (isBefore) low = middle;
      else high = middle;
    }
    return mix(ink, paper, (low + high) / 2);
  });
}
