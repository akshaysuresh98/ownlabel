/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ReactNode } from 'react';
import type { BoxColor } from '../../brand.config';
import type { ArtName } from '../../content/catalog';

/**
 * Flat drawings made only from the brand's own colours. Each one is centred in a
 * 200 by 200 square. Straps, cords and light beams run far past the edge on
 * purpose, so they reach the side of whatever they are placed in.
 *
 * The words are above the square, at the left. So only thin or pale things reach
 * up there, and a line through the middle needs a box twice as wide as its word.
 */
const DRAWINGS: Record<ArtName, ReactNode> = {
  headphones: (
    <>
      <g fill="none" stroke="var(--paper)" strokeWidth="7" opacity=".45">
        <circle cx="100" cy="116" r="96" />
        <circle cx="100" cy="116" r="122" />
        <circle cx="100" cy="116" r="148" />
        <circle cx="100" cy="116" r="174" />
      </g>
      <path d="M41 118V96a59 59 0 0 1 118 0v22" fill="none" stroke="var(--ink)" strokeWidth="15" />
      <rect x="50" y="102" width="16" height="66" rx="8" fill="var(--ink)" />
      <rect x="134" y="102" width="16" height="66" rx="8" fill="var(--ink)" />
      <path d="M52 98v74a37 37 0 0 1 0-74Z" fill="var(--red)" />
      <path d="M148 98v74a37 37 0 0 0 0-74Z" fill="var(--red)" />
    </>
  ),
  watch: (
    <>
      <path d="M69 12a16 16 0 0 1 16-16h30a16 16 0 0 1 16 16v1000H69Z" fill="var(--ink)" />
      <rect x="158" y="89" width="13" height="22" fill="var(--ink)" />
      <circle cx="100" cy="100" r="66" fill="var(--paper)" />
      <path d="M100 100V46a54 54 0 0 1 46.8 81Z" fill="var(--red)" />
      <circle cx="100" cy="100" r="7" fill="var(--ink)" />
    </>
  ),
  tablet: (
    <>
      <rect x="36" y="8" width="128" height="184" rx="9" fill="var(--paper)" />
      <svg x="47" y="19" width="106" height="162" viewBox="0 0 106 162">
        <rect width="106" height="162" fill="var(--sky)" />
        <circle cx="68" cy="56" r="25" fill="var(--yellow)" />
        <circle cx="22" cy="158" r="58" fill="var(--green)" />
        <circle cx="98" cy="172" r="56" fill="var(--ink)" />
      </svg>
    </>
  ),
  purifier: (
    <>
      <g fill="var(--paper)">
        <circle cx="74" cy="14" r="9" opacity=".9" />
        <circle cx="112" cy="-6" r="13" opacity=".7" />
        <circle cx="136" cy="24" r="6" opacity=".9" />
        <circle cx="88" cy="-36" r="7" opacity=".5" />
        <circle cx="140" cy="-46" r="9" opacity=".35" />
      </g>
      <path d="M48 200V96a52 52 0 0 1 104 0v104Z" fill="var(--paper)" />
      <path d="M100 62c23 14 23 41 0 55-23-14-23-41 0-55Z" fill="var(--green)" />
      <path d="M100 74v43" stroke="var(--paper)" strokeWidth="3.5" />
      <g fill="var(--ink)">
        <rect x="66" y="134" width="68" height="6" />
        <rect x="66" y="147" width="68" height="6" />
        <rect x="66" y="160" width="68" height="6" />
        <rect x="66" y="173" width="68" height="6" />
        <rect x="58" y="200" width="84" height="7" />
      </g>
    </>
  ),
  lamp: (
    <>
      <path d="M52 70h96l540 1000H-488Z" fill="var(--yellow)" />
      <rect x="97.5" y="-900" width="5" height="930" fill="var(--paper)" />
      <path d="M100 72m-15 0a15 15 0 0 0 30 0Z" fill="var(--paper)" />
      <path d="M44 72a56 56 0 0 1 112 0Z" fill="var(--pink)" />
      <rect x="89" y="8" width="22" height="13" fill="var(--paper)" />
    </>
  ),
  stylus: (
    <>
      <path
        d="M-900 150C-600 60-500 250-300 180S-60 90-20 150s50 66 78 30 30-46 42-22"
        fill="none"
        stroke="var(--paper)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <rect x="86" y="-4" width="28" height="112" rx="5" fill="var(--ink)" />
      <rect x="86" y="96" width="28" height="13" fill="var(--paper)" />
      <path d="M86 109h28l-14 49Z" fill="var(--red)" />
      <path d="M95.4 142h9.2L100 158Z" fill="var(--ink)" />
    </>
  ),
};

/** Crops for the front of a box, chosen so that nothing runs through the lettering. */
const ON_THE_BOX: Partial<Record<ArtName, string>> = {
  headphones: '8 22 184 164',
  stylus: '62 -8 76 180',
  purifier: '30 -40 140 248',
  lamp: '4 4 132 190',
  watch: '10 -2 180 200',
};

/** The colour behind the lettering at the foot of the box, where a drawing changes it. */
export const FOOT_COLOR: Partial<Record<ArtName, BoxColor>> = { lamp: 'yellow' };

interface ProductArtProps {
  name: ArtName;
  /** Crop for the front of a box. Leave it out for a large, open panel. */
  boxed?: boolean;
}

export function ProductArt({ name, boxed = false }: ProductArtProps) {
  return (
    <svg
      className="art"
      viewBox={(boxed && ON_THE_BOX[name]) || '0 0 200 200'}
      aria-hidden="true"
      focusable="false"
    >
      {DRAWINGS[name]}
    </svg>
  );
}
