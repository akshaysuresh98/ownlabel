/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { ARTICLES, type Article, type Block } from '../../content/journal';
import { Cover } from '../art/Cover';
import { formatDate } from '../../lib/format';
import { links } from '../lib/route';
import { Link } from '../lib/router';

export function ArticlePage({ article }: { article: Article }) {
  const next = ARTICLES[(ARTICLES.indexOf(article) + 1) % ARTICLES.length];
  return (
    <article className="article">
      <Cover name={article.cover} />
      <div className="article-text">
        <Link to={links.journal} className="back-link">
          Back to the journal
        </Link>
        <h1 tabIndex={-1}>{article.title}</h1>
        <time dateTime={article.date}>{formatDate(article.date)}</time>
        {article.body.map((block, index) => (
          <BodyBlock key={index} block={block} />
        ))}
        {next !== article && (
          <p className="article-next">
            Next: <Link to={links.article(next.slug)}>{next.title}</Link>
          </p>
        )}
      </div>
    </article>
  );
}

function BodyBlock({ block }: { block: Block }) {
  switch (block.type) {
    case 'paragraph':
      return <p>{block.text}</p>;
    case 'quote':
      return <p className="pull-quote">{block.text}</p>;
    case 'verse':
      return (
        <p className="verse">
          {block.lines.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
      );
  }
}
