/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Everything that makes this report yours is in this file, except its words and
 * numbers. Those are in content/.
 *
 * After changing a colour, run `npm run check:brand`. It tells you if any text
 * would be hard to read, or if two chart colours are too alike.
 */

export interface Theme {
  /** Used in the page and to remember the reader's choice. Letters and hyphens. */
  id: string;
  name: string;
  /** The signs: the bar at the top, the section numbers and the coloured sections. */
  sign: string;
  onSign: string;
  paper: string;
  /** Text, lines and most of the data. */
  ink: string;
  /** For charts with several series, in this order. Each one also gets a letter. */
  series: [string, string, string, string];
}

export interface Brand {
  name: string;
  logo: { src: string; width: number; height: number } | null;
  shareImage: string | null;
  locale: string;
  themes: Theme[];
  signFamily: string;
  textFamily: string;
  footer: { text: string; links: { label: string; href: string }[] };
}

/** design-reason: terracotta-accent: the orange is one of four data colours, and stays apart from the blue for colour-blind readers. */
const line: Theme['series'] = ['#1261C9', '#E2571B', '#0A8F72', '#8447BF'];

export const brand: Brand = {
  /** At the top left of every sign, in the browser tab, and in the names of downloads. */
  name: 'Report',

  /**
   * To use an image in place of the name, put it in public/ and point to it here:
   * { src: '/logo.svg', width: 120, height: 32 }
   * It is shown on a white plate, so that it can be seen on a sign of any colour.
   */
  logo: null,

  /** Optional link preview image, as a full https:// address (1200 by 630 pixels). */
  shareImage: null,

  /** The page's language, and how numbers are written. */
  locale: 'en-GB',

  /**
   * The first theme is the default. Readers can switch between them.
   * With only one theme here, the Colours button isn't shown.
   */
  themes: [
    { id: 'airport', name: 'Airport', sign: '#5BC2FF', onSign: '#000000', paper: '#FFFFFF', ink: '#000000', series: line },
    { id: 'motorway', name: 'Motorway', sign: '#0A4DA2', onSign: '#FFFFFF', paper: '#FFFFFF', ink: '#0A2A4F', series: line },
    { id: 'metro', name: 'Metro', sign: '#C8102E', onSign: '#FFFFFF', paper: '#FFFFFF', ink: '#26264D', series: line },
    { id: 'trail', name: 'Trail', sign: '#5B3A1E', onSign: '#FFFFFF', paper: '#F4F6F0', ink: '#33261A', series: line },
    { id: 'harbour', name: 'Harbour', sign: '#00695C', onSign: '#FFFFFF', paper: '#F1F8F8', ink: '#06343A', series: line },
    {
      id: 'night',
      name: 'Night',
      sign: '#FF9C87',
      onSign: '#000000',
      paper: '#14283D',
      ink: '#FFFFFF',
      series: ['#4C94F0', '#F0703A', '#1FB08C', '#B07BE8'],
    },
    {
      id: 'print',
      name: 'Print',
      sign: '#000000',
      onSign: '#FFFFFF',
      paper: '#FFFFFF',
      ink: '#000000',
      series: ['#000000', '#4A4A4A', '#7D7D7D', '#B5B5B5'],
    },
  ],

  /** To change a typeface, also change the two imports at the top of src/styles.css. */
  signFamily: "'Sofia Sans Extra Condensed Variable', 'Arial Narrow', Impact, sans-serif",
  textFamily: "'Sofia Sans Variable', Arial, sans-serif",

  footer: {
    text: 'Made with sample data. Replace the numbers and words in the content folder to publish your own report.',
    /** For example: { label: 'Privacy', href: 'https://example.com/privacy' } */
    links: [],
  },
};
