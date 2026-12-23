/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { ABOUT } from '../../content/about';
import { Material } from '../art/Material';

/** The shop's story, set out like the back of a box. */
export function About() {
  const { title, text, madeOf, doesNotContain, directions } = ABOUT;
  return (
    <section id="about" className="about" aria-labelledby="about-title">
      <div className="about-intro">
        <h2 id="about-title" tabIndex={-1}>
          {title}
        </h2>
        <p>{text}</p>
      </div>

      <div className="back-label">
        <div className="back-made-of">
          <h3>{madeOf.title}</h3>
          <p>{madeOf.text}</p>
          <ul className="materials">
            {madeOf.materials.map(({ name, label }) => (
              <li key={name}>
                <Material name={name} />
                {label}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>{doesNotContain.title}</h3>
          <ul className="back-list">
            {doesNotContain.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>{directions.title}</h3>
          <p>{directions.text}</p>
        </div>
      </div>
    </section>
  );
}
