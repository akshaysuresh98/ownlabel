/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Brand, Theme } from '../brand.config.ts';
import { contrast, mix, quieter, readableOn, scale } from './color.ts';

/** Steps in the heatmap, from the lowest values to the highest. */
export const HEAT_STEPS = 6;

const isDark = ({ paper, ink }: Theme) => contrast(paper, '#000000') < contrast(ink, '#000000');

/** Every colour the stylesheet uses, worked out from the few in brand.config.ts. */
export function themeColors(theme: Theme): Record<string, string> {
  const { sign, onSign, paper, ink, series } = theme;
  const [first, second] = series;
  const heat = scale(paper, ink, HEAT_STEPS);
  const rest = mix(ink, paper, 0.16);
  const onAny = [ink, paper, '#000000', '#FFFFFF'];
  /** The dark strips below the first sign and at the end of the page. */
  const strip = isDark(theme) ? mix(paper, '#000000', 0.6) : ink;
  const onStrip = isDark(theme) ? ink : paper;

  return {
    sign,
    'on-sign': onSign,
    /** Quiet text on a sign, and the outline of an empty square there. */
    'sign-muted': quieter(onSign, sign, 0.88),
    'sign-line': quieter(onSign, sign, 0.64, [sign], 3),
    paper,
    ink,
    muted: quieter(ink, paper, 0.7),
    line: mix(ink, paper, 0.2),
    /** Data that isn't the point right now. */
    rest,
    'on-rest': readableOn(rest, onAny),
    strip,
    'on-strip': onStrip,
    'strip-accent': contrast(sign, strip) >= 4.5 ? sign : onStrip,
    ...Object.fromEntries(series.map((color, i) => [`series-${i + 1}`, color])),
    ...Object.fromEntries(series.map((color, i) => [`on-series-${i + 1}`, readableOn(color, onAny)])),
    /** Opinions: from strongly disagree to strongly agree. */
    'opinion-1': second,
    'opinion-2': mix(second, paper, 0.45),
    'opinion-3': rest,
    'opinion-4': mix(first, paper, 0.45),
    'opinion-5': first,
    ...Object.fromEntries(heat.map((color, i) => [`heat-${i + 1}`, color])),
    ...Object.fromEntries(heat.map((color, i) => [`on-heat-${i + 1}`, readableOn(color, onAny)])),
  };
}

export function themeCss({ themes, signFamily, textFamily }: Brand): string {
  const variables = (theme: Theme) =>
    Object.entries(themeColors(theme))
      .map(([name, value]) => `--${name}:${value}`)
      .join(';');
  const rules = themes.map((theme, i) => `${i ? `[data-theme=${theme.id}]` : ':root'}{${variables(theme)}}`);

  // Dark pages use up ink, so a dark theme is printed in the colours of the first light one.
  const light = themes.find((theme) => !isDark(theme));
  const dark = themes.filter(isDark).map((theme) => `[data-theme=${theme.id}]`);
  if (light && dark.length) rules.push(`@media print{${dark.join()}{${variables(light)}}}`);
  return `:root{--sign-font:${signFamily};--text-font:${textFamily}}${rules.join('')}`;
}
