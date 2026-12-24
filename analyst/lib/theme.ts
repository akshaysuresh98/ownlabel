/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Brand } from '../brand.config';
import { contrast, darken, mix, quieter, readableOn } from './color';

/** How strongly each supporting tone is printed, as a share of the ink. */
const TONES = { muted: 0.76, holes: 0.3, line: 0.25 };

/** Every colour the stylesheet uses, worked out from the few in brand.config.ts. */
export function themeColors({ theme }: Brand): Record<string, string> {
  const { ink, paper, band, marker, alert, charts } = theme;
  return {
    ink,
    paper,
    band,
    marker,
    alert,
    muted: quieter(ink, paper, TONES.muted, [paper, band]),
    holes: mix(ink, paper, TONES.holes),
    line: mix(ink, paper, TONES.line),
    'on-marker': readableOn(marker, [ink, paper]),
    /** Where the marker goes over a bar, which shows through a little. */
    'marker-band': mix(marker, ink, 0.89),
    'on-alert': readableOn(alert, [paper, ink]),
    ...Object.fromEntries(charts.map((color, i) => [`chart-${i + 1}`, color])),
  };
}

const isDark = ({ theme }: Brand) => contrast(theme.paper, '#FFFFFF') > contrast(theme.ink, '#FFFFFF');

/** The brand on white paper. A dark one is turned round, because dark text on white is easier to read and takes less ink. */
export function onPaper(brand: Brand): Brand {
  const { theme } = brand;
  const paper = '#FFFFFF';
  if (!isDark(brand)) return { ...brand, theme: { ...theme, paper } };
  const ink = darken(theme.paper, 12);
  return {
    ...brand,
    theme: { ...theme, ink, paper, band: mix(ink, paper, 0.1), alert: darken(theme.alert, 5.6), charts: theme.charts.map((color) => darken(color, 3)) },
  };
}

export function themeCss(brand: Brand): string {
  const { theme } = brand;
  const variables = (from: Brand) => Object.entries(themeColors(from)).map(([name, value]) => `--${name}:${value}`).join(';');
  const screen = `:root{${variables(brand)};--font:${theme.fontFamily};--mono:${theme.monoFamily}}`;
  if (theme.paper.toUpperCase() === '#FFFFFF') return screen;

  const paper = variables(onPaper(brand));
  // A logo for a dark page keeps some of that page behind it.
  const logo = isDark(brand) ? `.print .name-logo{box-sizing:content-box;padding:10px 12px;background:${theme.paper}}` : '';
  return `${screen}@media print{:root{${paper}}}.print{${paper}}${logo}`;
}

/** The colours that server/python/make_chart.py draws with. */
export function chartTheme(brand: Brand) {
  const { ink, paper, band, muted, line } = themeColors(brand);
  return { series: brand.theme.charts, ink, muted, line, paper, low: band };
}
