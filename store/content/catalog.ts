/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import type { BoxColor } from '../brand.config';

export type Category = 'Audio' | 'Wearable' | 'Mobile' | 'Home';

/** Drawings that ship with the template. See src/art/ProductArt.tsx. */
export type ArtName = 'headphones' | 'watch' | 'tablet' | 'purifier' | 'lamp' | 'stylus';

export interface Product {
  id: string;
  /** The address of the product page: /products/<slug> */
  slug: string;
  /** The model name, such as "Harmony". */
  name: string;
  /** What it is, in one or two plain words. This is what the box says. */
  kind: string;
  tagline: string;
  description: string;
  longDescription: string;
  price: number;
  category: Category;
  features: string[];
  /** When set, a shopper has to pick one before adding to the cart. */
  sizes?: string[];
  /** Printed on the back of the box. */
  back: { inTheBox: string[]; madeOf: string; directions: string };
  /** Width and height set the shape of the box on the shelf, in any one unit. */
  box: { color: BoxColor; width: number; height: number };
  art: ArtName;
  /** Use a photo in place of the drawing: { src: '/photos/harmony.jpg', alt: '…' } */
  photo?: { src: string; alt: string };
}

export const PRODUCTS: Product[] = [
  {
    id: 'p1',
    slug: 'harmony',
    name: 'Harmony',
    kind: 'Headphones',
    tagline: 'Listen naturally.',
    description:
      'Open-air sound in a breathable fabric shell, with a headband cast from recycled sandstone.',
    longDescription:
      'Most headphones shut the room out. Harmony lets a little of it back in. Open-air drivers sit inside acoustic fabric that keeps an even temperature, and the headband is cast from a recycled sandstone composite that stays cool to the touch.',
    price: 429,
    category: 'Audio',
    features: ['Noise cancelling when you want it', '50-hour battery', 'Wide, natural sound'],
    back: {
      inTheBox: ['Headphones', 'Charging cable', 'Cotton pouch'],
      madeOf: 'Acoustic fabric, recycled sandstone composite',
      directions: 'Put them on. Carry on.',
    },
    box: { color: 'yellow', width: 20, height: 25 },
    art: 'headphones',
  },
  {
    id: 'p2',
    slug: 'epoch',
    name: 'Epoch',
    kind: 'Watch',
    tagline: 'Moments, not minutes.',
    description: 'A calm watch with a paper-like face, a ceramic case and a plant-based strap.',
    longDescription:
      'Epoch shows the day as it passes, on a face that looks like paper and never glows. It reads stress from skin temperature and heart rate, and taps your wrist when it is time to breathe. The ceramic case is hypoallergenic and polished by hand.',
    price: 349,
    category: 'Wearable',
    features: ['Stress tracking', 'Paper-like display', '7-day battery'],
    sizes: ['S', 'M', 'L'],
    back: {
      inTheBox: ['Watch', 'Strap in your size', 'Charging stand'],
      madeOf: 'Ceramic, plant-based leather',
      directions: 'Wear it. Look at it less.',
    },
    box: { color: 'sky', width: 13, height: 16 },
    art: 'watch',
  },
  {
    id: 'p3',
    slug: 'canvas',
    name: 'Canvas',
    kind: 'Tablet',
    tagline: 'A screen that rests your eyes.',
    description: 'A tablet with a matte screen that looks and feels like good paper.',
    longDescription:
      'A screen should not feel like staring into a light bulb. Canvas scatters the light in the room across a finely etched matte panel, so pages, sketches and pictures sit on it like print. Read on it, draw on it, or lean it on a shelf and let it be a picture.',
    price: 1099,
    category: 'Mobile',
    features: ['Matte, paper-like OLED', 'Portrait camera', 'Sandstone-textured back'],
    back: {
      inTheBox: ['Tablet', 'Charging cable', 'Folding stand'],
      madeOf: 'Etched glass, aluminium, sandstone composite',
      directions: 'Read, draw, or prop it up.',
    },
    box: { color: 'red', width: 22, height: 29 },
    art: 'tablet',
  },
  {
    id: 'p4',
    slug: 'essence',
    name: 'Essence',
    kind: 'Air purifier',
    tagline: 'Clean air, barely a sound.',
    description: 'A very quiet purifier with a moss filter, a HEPA filter and a scent tray.',
    longDescription:
      'Essence draws air through living moss and then through a HEPA filter. Add cedar, bergamot or rain oil and it scents the room to suit the time of day. At night it drops to its quietest speed and the lights go out.',
    price: 599,
    category: 'Home',
    features: ['Moss and HEPA filters', 'Scent diffuser', 'Dark, silent night mode'],
    back: {
      inTheBox: ['Purifier', 'Moss filter', 'HEPA filter', 'Three oils'],
      madeOf: 'Unpolished aluminium, organic cotton, moss',
      directions: 'Stand it anywhere. Breathe.',
    },
    box: { color: 'green', width: 25, height: 40 },
    art: 'purifier',
  },
  {
    id: 'p5',
    slug: 'beam',
    name: 'Beam',
    kind: 'Lamp',
    tagline: 'Light that follows the sun.',
    description: 'A pendant lamp that is clear and cool by day and candle-warm by evening.',
    longDescription:
      'Beam follows your local sunrise and sunset. It gives clear, cool light while you work, then warms to amber with no blue light as the evening comes in. There is no switch to find: wave a hand to brighten or dim it.',
    price: 249,
    category: 'Home',
    features: ['Follows sunrise and sunset', 'Warm dimming', 'Touch-free control'],
    back: {
      inTheBox: ['Lamp', '2 m cotton cord', 'Ceiling hook'],
      madeOf: 'Spun aluminium, cotton-covered cord',
      directions: 'Hang it up. Wave to dim.',
    },
    box: { color: 'blue', width: 19, height: 34 },
    art: 'lamp',
  },
  {
    id: 'p6',
    slug: 'scribe',
    name: 'Scribe',
    kind: 'Stylus',
    tagline: 'Writes like a pencil.',
    description: 'A stylus with the drag of graphite on paper. It charges on the side of Canvas.',
    longDescription:
      'Scribe has a soft tip that copies the slight friction of graphite on paper, and it is weighted so your hand forgets it is there. Snap it to the side of Canvas and it charges.',
    price: 129,
    category: 'Mobile',
    features: ['No visible lag', 'Textured tip', 'Charges on Canvas'],
    back: {
      inTheBox: ['Stylus', 'Two spare tips'],
      madeOf: 'Aluminium, soft elastomer tip',
      directions: 'Hold like a pencil.',
    },
    box: { color: 'pink', width: 8, height: 23 },
    art: 'stylus',
  },
];

/** The filter above the range, in the order the products first use them. */
export const CATEGORIES: Category[] = [...new Set(PRODUCTS.map((product) => product.category))];

/** "Harmony headphones" */
export const fullName = (product: Product) => `${product.name} ${product.kind.toLowerCase()}`;
