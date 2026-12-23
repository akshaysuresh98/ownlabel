/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Everything that makes this analyst yours is in this file.
 *
 * After changing a colour, run `npm run check:brand`. It tells you if any text
 * would be hard to read, or if two chart colours are too alike.
 */

export interface Brand {
  name: string;
  logo: { src: string; width: number; height: number } | null;
  description: string;
  shareImage: string | null;
  locale: string;
  theme: {
    ink: string;
    paper: string;
    band: string;
    marker: string;
    alert: string;
    charts: string[];
    fontFamily: string;
    monoFamily: string;
  };
  intro: { title: string; text: string };
  questionHint: string;
  starterQuestions: string[];
  notice: { text: string; links: { label: string; href: string }[] } | null;
}

export const brand: Brand = {
  /**
   * Printed in dots at the top of the page and of every PDF. Letters without
   * accents, numbers and simple punctuation work. Any other name is set in the
   * normal typeface.
   */
  name: 'Analyst',

  /**
   * To use an image at the top of the page, put it in public/ and point to it here:
   * { src: '/logo.svg', width: 120, height: 32 }
   */
  logo: null,

  /** For search engines and link previews. */
  description: 'Add a CSV file, ask a question, and get an answer with charts, tables and next steps.',

  /** Optional link preview image, as a full https:// address (1200 by 630 pixels). */
  shareImage: null,

  /** How numbers and dates are written. */
  locale: 'en-US',

  theme: {
    /** Text, buttons and lines. The quieter greens are mixed from it. */
    ink: '#0F3D2A',
    paper: '#FFFFFF',
    /** The bars across the paper. Also the palest shade in a heatmap. */
    band: '#E3F2E7',
    /** The highlighter, for columns that your question mentions. */
    marker: '#FFE14A',
    /** Errors and the Stop button. */
    alert: '#B3261E',
    /** Used in this order, here and in the pictures that the agent draws. */
    charts: ['#106C3E', '#337AEF', '#E66700', '#622CB5', '#E0AB22', '#BF2A82'],
    /** To change a typeface, also change the imports in src/main.tsx and src/lib/pdf.ts. */
    fontFamily: "'Atkinson Hyperlegible Next Variable', 'Atkinson Fallback', Arial, sans-serif",
    monoFamily: "'Atkinson Hyperlegible Mono Variable', ui-monospace, Consolas, monospace",
  },

  intro: {
    title: 'Ask your spreadsheet a question',
    text: 'Add a CSV file and say what you want to know. The analyst writes and runs the Python, then prints the answer with charts and tables.',
  },

  questionHint: 'Which products bring in the most revenue, and is that changing?',

  /** Offered before a file is added. After that, the suggestions use its column names. */
  starterQuestions: [
    'What are the main trends, and what is driving them?',
    'Which groups are largest, and how do they differ?',
    'Is there anything unusual that I should look into?',
  ],

  /**
   * The words above the Run button about where the data goes. By default they fit
   * the AI that the server uses (see server/notice.ts). To write your own:
   * { text: 'Your files go to …', links: [{ label: 'Privacy', href: 'https://…' }] }
   */
  notice: null,
};
