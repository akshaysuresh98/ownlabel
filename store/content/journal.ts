/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

export type CoverName = 'weave' | 'room' | 'sprout';

/** An article is a list of blocks, so it can be edited without touching any markup. */
export type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'verse'; lines: string[] };

export interface Article {
  slug: string;
  title: string;
  /** Year-month-day. It is shown in the format of brand.locale. */
  date: string;
  excerpt: string;
  cover: CoverName;
  body: Block[];
}

export const ARTICLES: Article[] = [
  {
    slug: 'the-psychology-of-texture',
    title: 'The psychology of texture',
    date: '2025-04-12',
    excerpt: 'Why our fingertips miss natural surfaces in a world of glass and plastic.',
    cover: 'weave',
    body: [
      {
        type: 'paragraph',
        text: 'Our phones are smooth glass, our laptops polished metal, our worktops engineered stone. There is no resistance, no grit and no grain. And yet our hands go looking for it.',
      },
      {
        type: 'paragraph',
        text: 'Fingertips are among the most sensitive parts of the body. They read an object’s age, its temperature and what it is made of before we have looked at it properly. Give them nothing to read and something small goes missing from the day.',
      },
      { type: 'quote', text: 'To touch a thing is to start to know it.' },
      {
        type: 'paragraph',
        text: 'So we design for the hand as much as for the eye. Sandstone that warms under your palm. Fabric with a weave you can trace. Metal left unpolished, so that it keeps a record of being used.',
      },
    ],
  },
  {
    slug: 'living-with-less',
    title: 'Living with less',
    date: '2025-03-28',
    excerpt: 'What an empty room can teach the people who fill it.',
    cover: 'room',
    body: [
      {
        type: 'paragraph',
        text: 'Emptiness is not nothing. In Japanese design the word ma describes the space between things: the pause that gives shape to the whole.',
      },
      {
        type: 'paragraph',
        text: 'We tend to do the opposite. We buy devices to save time and end up with less of it. Each one arrives with a light, a sound and a reason to look at it.',
      },
      {
        type: 'verse',
        lines: [
          'The room is empty',
          'but full of light.',
          'The mind is quiet',
          'but full of thought.',
          'This is the weight',
          'of living with less.',
        ],
      },
      {
        type: 'paragraph',
        text: 'Every product on the shelf started with the same question. What can come out? We stopped when taking away one more thing would have made it worse.',
      },
    ],
  },
  {
    slug: 'spring-moodboard',
    title: 'Spring moodboard',
    date: '2025-03-15',
    excerpt: 'Notes from the studio: morning mist, wet stone and pale linen.',
    cover: 'sprout',
    body: [
      {
        type: 'paragraph',
        text: 'Spring changes the light in the studio first. The hard, low angles of winter go soft, and paler colours start to make sense again: the grey of wet pavement, unbleached linen, the dusty green of sage.',
      },
      {
        type: 'paragraph',
        text: 'This month’s board is about in-between states. Not cold and not hot, not dark and not bright. The year has only just got up.',
      },
      {
        type: 'verse',
        lines: ['A green shoot pushes through,', 'grey stone cold against the skin.', 'The sun warms the air.'],
      },
    ],
  },
];
