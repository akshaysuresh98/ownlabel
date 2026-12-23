/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Insight } from '../../lib/report';
import type { CSSProperties } from 'react';
import { longestWord } from '../lib/paper';
import { Markdown } from './Markdown';

/** The findings, each on its own row of the paper with its number in front. */
export function Findings({ insights }: { insights: Insight[] }) {
  if (!insights.length) return null;
  return (
    <ul className="figures">
      {insights.map(({ title, detail, metric, value }, i) => (
        <li key={i}>
          <p className="figure">
            {value && <strong style={{ '--digits': longestWord(value) } as CSSProperties}>{value}</strong>}
            {metric && <span>{metric}</span>}
          </p>
          <div>
            {title && <h3>{title}</h3>}
            {detail && <Markdown>{detail}</Markdown>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function NextSteps({ items }: { items: string[] }) {
  return (
    <ul className="next-steps">
      {items.map((item, i) => (
        <li key={i}>
          <Markdown>{item}</Markdown>
        </li>
      ))}
    </ul>
  );
}
