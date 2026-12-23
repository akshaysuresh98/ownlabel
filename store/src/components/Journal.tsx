/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { ARTICLES } from '../../content/journal';
import { Cover } from '../art/Cover';
import { formatDate } from '../../lib/format';
import { links } from '../lib/route';
import { Link } from '../lib/router';

export function Journal() {
  return (
    <section id="journal" className="journal" aria-labelledby="journal-title">
      <h2 id="journal-title" tabIndex={-1}>
        Journal
      </h2>
      <ul className="stories">
        {ARTICLES.map((article) => (
          <li key={article.slug} className="story">
            <Cover name={article.cover} />
            <div className="story-text">
              <h3>
                <Link to={links.article(article.slug)} className="story-link">
                  {article.title}
                </Link>
              </h3>
              <p>{article.excerpt}</p>
              <time dateTime={article.date}>{formatDate(article.date)}</time>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
