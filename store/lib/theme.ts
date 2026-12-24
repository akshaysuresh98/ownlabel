/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Brand } from '../brand.config';
import { mix, quieter, readableOn } from './color';

/** How strongly each supporting tone is printed, as a share of the ink. */
const TONES = { muted: 0.78, line: 0.24, wash: 0.07 };

/** Every colour the stylesheet uses, worked out from the few in brand.config.ts. */
export function themeColors({ theme }: Brand): Record<string, string> {
  const { ink, paper, boxes } = theme;
  const wash = mix(ink, paper, TONES.wash);
  const colors: Record<string, string> = {
    ink,
    paper,
    muted: quieter(ink, paper, TONES.muted, [paper, wash]),
    line: mix(ink, paper, TONES.line),
    wash,
  };
  for (const [name, color] of Object.entries(boxes)) {
    colors[name] = color;
    // Text on a box is printed in the ink or left as bare paper, whichever reads better.
    colors[`on-${name}`] = readableOn(color, [ink, paper]);
  }
  return colors;
}

export function themeCss(brand: Brand): string {
  const variables = Object.entries(themeColors(brand)).map(([name, value]) => `--${name}:${value}`);
  // --letters lets the shop's name be set at a size that fits, however long it is.
  variables.push(`--font:${brand.theme.fontFamily}`, `--letters:${[...brand.name].length}`);
  return `:root{${variables.join(';')}}`;
}
