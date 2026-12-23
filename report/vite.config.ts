/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { existsSync, readFileSync } from 'node:fs';
import { type HtmlTagDescriptor, type Plugin, defineConfig } from 'vite';
import { brand } from './brand.config.ts';
import { report } from './content/report.ts';
import { slug } from './lib/format.ts';
import { html } from './lib/html.ts';
import { themeCss } from './lib/theme.ts';
import { renderPage } from './page/page.ts';

const { name, themes, locale, shareImage, logo } = brand;
const [{ sign, onSign }] = themes;

/** The first letter of the name on a small sign. */
const icon = html`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="4" fill="${sign}"/><text
  x="16" y="26" font-family="Arial Narrow,Arial,sans-serif" font-size="28" font-weight="800" text-anchor="middle" fill="${onSign}">${[...name][0]}</text></svg>`;

/** Before the page is drawn, so that it never flashes in other colours. */
const restoreTheme = `try{var t=localStorage.getItem(${JSON.stringify(`${slug(name)}.theme`)});if(${JSON.stringify(
  themes.map((theme) => theme.id),
)}.indexOf(t)>-1)document.documentElement.dataset.theme=t}catch(e){}`;

/** Writes the page, its description, the colours and the icon into index.html. */
function writePage(): Plugin {
  return {
    name: 'write-page',
    transformIndexHtml: {
      order: 'pre',
      handler(page) {
        const title = `${report.title} | ${name}`;
        const meta = (attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: 'meta', attrs, injectTo: 'head' });
        const about = { '@context': 'https://schema.org', '@type': 'Report', headline: report.title, inLanguage: locale, publisher: { '@type': 'Organization', name } };
        return {
          html: page
            .replace('<html>', () => `<html lang="${locale}" data-theme="${themes[0].id}">`)
            .replace('<title></title>', () => html`<title>${title}</title>`.text)
            .replace('<!--page-->', renderPage),
          tags: [
            { tag: 'style', children: themeCss(brand), injectTo: 'head-prepend' },
            { tag: 'script', children: restoreTheme, injectTo: 'head-prepend' },
            meta({ name: 'description', content: report.intro }),
            meta({ name: 'theme-color', content: sign }),
            meta({ property: 'og:type', content: 'article' }),
            meta({ property: 'og:site_name', content: name }),
            meta({ property: 'og:title', content: report.title }),
            meta({ property: 'og:description', content: report.intro }),
            ...(shareImage ? [meta({ property: 'og:image', content: shareImage }), meta({ name: 'twitter:card', content: 'summary_large_image' })] : []),
            { tag: 'link', attrs: { rel: 'icon', href: `data:image/svg+xml,${encodeURIComponent(icon.text)}` }, injectTo: 'head' },
            { tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(about).replace(/</g, '\\u003c'), injectTo: 'head' },
          ],
        };
      },
    },
  };
}

/** Whether a font file covers any of the characters. Its unicode-range looks like U+0-FF,U+131. */
function covers(fontFace: string, used: Set<number>): boolean {
  const ranges = /unicode-range:\s*([^;}]+)/i.exec(fontFace)?.[1].split(',') ?? [];
  if (!ranges.length) return true;
  return ranges.some((range) => {
    const [from, to = from] = range.trim().replace(/^U\+/i, '').split('-');
    const [first, last] = [parseInt(from.replace(/\?/g, '0'), 16), parseInt(to.replace(/\?/g, 'F'), 16)];
    return [...used].some((code) => code >= first && code <= last);
  });
}

/** Puts everything into index.html, so that the report is one file that can be sent or hosted anywhere. */
function oneFile(): Plugin {
  return {
    name: 'one-file',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html'];
      if (page?.type !== 'asset') return this.error('index.html is missing from the build');
      let text = String(page.source);

      for (const [file, item] of Object.entries(bundle)) {
        const address = file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (item.type === 'chunk') {
          const code = item.code.replace(/<\/(script)/gi, '<\\/$1');
          text = text.replace(new RegExp(`<script[^>]*src="[^"]*${address}"[^>]*></script>`), '');
          text = text.replace('</body>', () => `<script type="module">${code}</script></body>`);
          delete bundle[file];
        } else if (file.endsWith('.css')) {
          const used = new Set([...text].map((character) => character.codePointAt(0)!));
          const css = String(item.source).replace(/@font-face\s*{[^}]*}/g, (face) => (covers(face, used) ? face : ''));
          text = text.replace(new RegExp(`<link[^>]*href="[^"]*${address}"[^>]*>`), () => `<style>${css}</style>`);
          delete bundle[file];
        }
      }

      const logoFile = logo && `public${logo.src}`;
      if (logoFile && existsSync(logoFile)) {
        const kind = logoFile.endsWith('.svg') ? 'svg+xml' : logoFile.split('.').pop();
        text = text.replaceAll(`src="${logo.src}"`, `src="data:image/${kind};base64,${readFileSync(logoFile, 'base64')}"`);
      }
      page.source = text;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [writePage(), oneFile()],
  server: { port: 3000 },
  build: { assetsInlineLimit: () => true, modulePreload: false, cssCodeSplit: false },
});
