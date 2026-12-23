/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CSSProperties, ReactNode } from 'react';
import type { CoverName } from '../../content/journal';

/** `focus` is how far down the drawing the subject sits. A wide, short frame keeps that part. */
const COVERS: Record<CoverName, { ground: string; focus: string; drawing: ReactNode }> = {
  weave: {
    ground: 'red',
    focus: '50%',
    drawing: (
      <>
        <defs>
          <pattern id="weave" width="150" height="150" patternUnits="userSpaceOnUse">
            <path d="M0 5h150v65H0zM0 80h150v65H0z" fill="var(--yellow)" />
            <path d="M5 0h65v75H5zM80 75h65v75H80z" fill="var(--pink)" />
            <path d="M5 75h65v5H5zM5 145h65v5H5zM80 0h65v5H80zM80 70h65v5H80z" fill="var(--pink)" />
          </pattern>
        </defs>
        <rect width="600" height="450" fill="url(#weave)" />
      </>
    ),
  },
  room: {
    ground: 'sky',
    focus: '88%',
    drawing: (
      <>
        <path d="M430 0h170v450H262Z" fill="var(--paper)" opacity=".6" />
        <rect y="372" width="600" height="78" fill="var(--ink)" />
        <rect x="186" y="296" width="76" height="76" fill="var(--red)" />
      </>
    ),
  },
  sprout: {
    ground: 'green',
    focus: '30%',
    drawing: (
      <>
        <circle cx="410" cy="96" r="64" fill="var(--yellow)" />
        <path d="M0 330q300-70 600 0v120H0Z" fill="var(--ink)" />
        <path d="M288 312V206" stroke="var(--pink)" strokeWidth="14" strokeLinecap="round" />
        <path d="M288 226c-74 4-104-34-108-84 66-6 104 24 108 84Z" fill="var(--pink)" />
        <path d="M288 200c2-60 38-92 100-92 0 58-36 92-100 92Z" fill="var(--paper)" />
      </>
    ),
  },
};

/** The picture for an article. It crops to fill its frame, like a photo would. */
export function Cover({ name }: { name: CoverName }) {
  const { ground, focus, drawing } = COVERS[name];
  return (
    <span className="cover" style={{ '--box': `var(--${ground})`, '--focus': focus } as CSSProperties}>
      <svg viewBox="0 0 600 450" aria-hidden="true" focusable="false">
        {drawing}
      </svg>
    </span>
  );
}
