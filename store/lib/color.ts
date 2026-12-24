/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

type Rgb = [number, number, number];

export function parseHex(hex: string): Rgb {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) throw new Error(`"${hex}" is not a colour like #15256B`);
  const digits = match[1].length === 3 ? [...match[1]].map((d) => d + d).join('') : match[1];
  return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16)) as Rgb;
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

function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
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
  return candidates.reduce((best, next) =>
    contrast(next, background) > contrast(best, background) ? next : best,
  );
}
