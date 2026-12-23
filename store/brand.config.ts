/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Everything that makes this shop yours is in this file.
 *
 * Products live in content/catalog.ts, articles in content/journal.ts and the
 * "back of the box" section in content/about.ts.
 *
 * After changing a colour, run `npm run check:brand`. It tells you if any text
 * would be hard to read.
 */

/** The box colours a product can use. The drawings are built from them too. */
export type BoxColor = 'yellow' | 'sky' | 'red' | 'green' | 'blue' | 'pink';

export interface Brand {
  name: string;
  logo: { src: string; width: number; height: number } | null;
  description: string;
  shareImage: string | null;
  locale: string;
  currency: string;
  theme: {
    ink: string;
    paper: string;
    boxes: Record<BoxColor, string>;
    fontFamily: string;
  };
  hero: { title: string; text: string; action: string };
  newsletter: { title: string; text: string; endpoint: string | null };
  assistant: {
    enabled: boolean;
    name: string;
    greeting: string;
    suggestions: string[];
    voice: string;
  };
  checkoutNote: string;
}

export const brand: Brand = {
  /** Printed in the header, the footer, the page title and on every box. */
  name: 'Store',

  /**
   * To use an image in the header, put it in public/ and point to it here:
   * { src: '/logo.svg', width: 120, height: 32 }
   */
  logo: null,

  /** For search engines and link previews. */
  description:
    'Six quiet things for the home: headphones, a watch, a tablet, an air purifier, a lamp and a stylus.',

  /** Optional link preview image, as a full https:// address (1200 by 630 pixels). */
  shareImage: null,

  locale: 'en-US',
  currency: 'USD',

  theme: {
    /** The one ink. Text, buttons, lines, the shelf and the footer are printed in it. */
    ink: '#15256B',
    paper: '#FFFFFF',
    boxes: {
      yellow: '#F7C325',
      sky: '#A7CDEB',
      red: '#D53527',
      green: '#1E7D4B',
      blue: '#2447B8',
      pink: '#F4B6C8',
    },
    /** To change the typeface, also change the import at the top of src/main.tsx. */
    fontFamily: "'Familjen Grotesk Variable', 'Familjen Fallback', Arial, sans-serif",
  },

  hero: {
    title: 'Six quiet things for the home',
    text: 'Headphones, a watch, a tablet, an air purifier, a lamp and a stylus. Each does its job and stays out of the way.',
    action: 'See the range',
  },

  newsletter: {
    title: 'New things, now and then',
    text: 'One short email when something joins the shelf.',
    /** Where to POST { email }. While this is null the form says it is a demo. */
    endpoint: null,
  },

  assistant: {
    enabled: true,
    name: 'Shop assistant',
    greeting: 'Hello. Ask me about anything on the shelf.',
    suggestions: [
      'Which one is best for sleep?',
      'What works with the tablet?',
      'What can I get for under $300?',
    ],
    /** How the assistant should sound. The product list is added for you. */
    voice: 'Plain, warm and brief. Use everyday words and no sales talk.',
  },

  checkoutNote: 'This is a sample shop, so nothing can be bought here.',
};
