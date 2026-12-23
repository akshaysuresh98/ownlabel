/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ReactNode } from 'react';
import type { MaterialName } from '../../content/about';

/** Evenly scattered, and the same on every visit. */
const SPECKLE = Array.from({ length: 110 }, (_, i) => ({
  cx: ((i * 0.7548777) % 1) * 160,
  cy: ((i * 0.5698403) % 1) * 120,
  r: 1 + ((i * 13) % 5) * 0.5,
}));

const SWATCHES: Record<MaterialName, ReactNode> = {
  sandstone: (
    <>
      <rect width="160" height="120" fill="var(--yellow)" />
      {SPECKLE.map((dot, i) => (
        <circle key={i} {...dot} fill={i % 3 ? 'var(--ink)' : 'var(--paper)'} />
      ))}
    </>
  ),
  aluminium: (
    <>
      <rect width="160" height="120" fill="var(--sky)" />
      {Array.from({ length: 20 }, (_, i) => (
        <rect key={i} y={i * 6} width="160" height={1 + (i % 3)} fill="var(--paper)" />
      ))}
    </>
  ),
  ceramic: (
    <>
      <rect width="160" height="120" fill="var(--pink)" />
      <path d="M-10 120C30 20 90 10 170-10V40C100 44 60 70 40 120Z" fill="var(--paper)" />
    </>
  ),
  cotton: (
    <>
      <rect width="160" height="120" fill="var(--green)" />
      {Array.from({ length: 48 }, (_, i) => (
        <rect
          key={i}
          x={(i % 8) * 20 + ((i >> 3) % 2 ? 11 : 1)}
          y={(i >> 3) * 20 + 7}
          width="12"
          height="6"
          fill="var(--paper)"
        />
      ))}
    </>
  ),
};

export function Material({ name }: { name: MaterialName }) {
  return (
    <svg className="material" viewBox="0 0 160 120" aria-hidden="true" focusable="false">
      {SWATCHES[name]}
    </svg>
  );
}
