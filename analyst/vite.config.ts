import react from '@vitejs/plugin-react';
import { type HtmlTagDescriptor, type Plugin, defineConfig } from 'vite';
import { brand } from './brand.config';
import { dotMatrix } from './lib/dots';
import { themeCss } from './lib/theme';

/** The first letter of the name, in dots or in plain type. */
function icon(): string {
  const { ink, paper } = brand.theme;
  const letter = [...brand.name][0] ?? '';
  const dots = dotMatrix(letter)?.dots.map(([x, y]) => `<circle cx="${8 + x * 4}" cy="${4 + y * 4}" r="1.9"/>`);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="${paper}"><path fill="${ink}" d="M0 0h32v32H0z"/>` +
    (dots?.join('') ??
      `<text x="16" y="24" font-family="Arial,sans-serif" font-size="23" font-weight="700" text-anchor="middle">${letter}</text>`) +
    '</svg>'
  );
}

/** Writes the name, description, colours and icon from brand.config.ts into index.html. */
function brandHtml(): Plugin {
  return {
    name: 'brand-html',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const { name, description, shareImage, theme, intro } = brand;
        const title = `${name}: ${intro.title}`;
        const meta = (attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: 'meta', attrs, injectTo: 'head' });
        // The two font files every page needs. Loading them early avoids a flash of the fallback.
        const fonts = Object.keys(bundle ?? {}).filter((file) => /-latin-wght-normal.*\.woff2$/.test(file));

        return {
          html: html.replace('<title></title>', `<title>${title}</title>`),
          tags: [
            { tag: 'style', children: themeCss(brand), injectTo: 'head-prepend' },
            meta({ name: 'description', content: description }),
            meta({ name: 'theme-color', content: theme.paper }),
            meta({ property: 'og:type', content: 'website' }),
            meta({ property: 'og:site_name', content: name }),
            meta({ property: 'og:title', content: title }),
            meta({ property: 'og:description', content: description }),
            ...(shareImage ? [meta({ property: 'og:image', content: shareImage })] : []),
            { tag: 'link', attrs: { rel: 'icon', href: `data:image/svg+xml,${encodeURIComponent(icon())}` }, injectTo: 'head' },
            ...fonts.map((file) => ({
              tag: 'link',
              attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${file}`, crossorigin: true },
              injectTo: 'head' as const,
            })),
          ],
        };
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), brandHtml()],
  build: { outDir: 'dist/client', emptyOutDir: true },
});
