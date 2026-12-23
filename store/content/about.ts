/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

export type MaterialName = 'sandstone' | 'aluminium' | 'ceramic' | 'cotton';

/** The "back of the box" section on the home page. */
export const ABOUT = {
  title: 'What it says on the back',
  text: 'We started with a simple idea: technology should not feel like technology. It should feel like a stone smoothed by a river, or a page turned in a book. So we print what matters on the box, and leave the rest out.',
  madeOf: {
    title: 'Made of',
    text: 'Plain materials that mark and soften with use. They are meant to look like yours after a while.',
    materials: [
      { name: 'sandstone', label: 'Recycled sandstone' },
      { name: 'aluminium', label: 'Unpolished aluminium' },
      { name: 'ceramic', label: 'Hand-polished ceramic' },
      { name: 'cotton', label: 'Organic cotton' },
    ] satisfies { name: MaterialName; label: string }[],
  },
  doesNotContain: {
    title: 'Does not contain',
    items: ['Blinking lights', 'Notification sounds', 'Blue light after sunset'],
  },
  directions: {
    title: 'Directions',
    text: 'Take it out of the box. Switch it on. Forget about it until you need it.',
  },
};
