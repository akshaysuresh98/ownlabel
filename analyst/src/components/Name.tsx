/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { brand } from '../../brand.config';
import { dotMatrix } from '../../lib/dots';

const DOT = 5;
const matrix = dotMatrix(brand.name);

/** The name in dots, like a line printer would write it, or the logo from brand.config.ts. */
export function Name() {
  if (brand.logo) return <img className="name-logo" {...brand.logo} alt={brand.name} />;
  if (!matrix) return <span className="name-plain">{brand.name}</span>;
  const [width, height] = [matrix.width * DOT, matrix.height * DOT];
  return (
    <svg className="name-dots" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={brand.name}>
      {matrix.dots.map(([x, y]) => (
        <circle key={`${x} ${y}`} cx={(x + 0.5) * DOT} cy={(y + 0.5) * DOT} r={DOT * 0.46} />
      ))}
    </svg>
  );
}
