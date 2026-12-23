/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * A five by seven dot alphabet, like the one in an old line printer. Each letter
 * is seven rows, and each row is a hex number whose five bits are the dots.
 */
const GLYPHS: Record<string, string> = {
  A: '0E 11 11 1F 11 11 11', B: '1E 11 11 1E 11 11 1E', C: '0E 11 10 10 10 11 0E', D: '1C 12 11 11 11 12 1C',
  E: '1F 10 10 1E 10 10 1F', F: '1F 10 10 1E 10 10 10', G: '0E 11 10 17 11 11 0F', H: '11 11 11 1F 11 11 11',
  I: '0E 04 04 04 04 04 0E', J: '07 02 02 02 02 12 0C', K: '11 12 14 18 14 12 11', L: '10 10 10 10 10 10 1F',
  M: '11 1B 15 15 11 11 11', N: '11 19 19 15 13 13 11', O: '0E 11 11 11 11 11 0E', P: '1E 11 11 1E 10 10 10',
  Q: '0E 11 11 11 15 12 0D', R: '1E 11 11 1E 14 12 11', S: '0F 10 10 0E 01 01 1E', T: '1F 04 04 04 04 04 04',
  U: '11 11 11 11 11 11 0E', V: '11 11 11 11 11 0A 04', W: '11 11 11 15 15 15 0A', X: '11 11 0A 04 0A 11 11',
  Y: '11 11 11 0A 04 04 04', Z: '1F 01 02 04 08 10 1F',
  a: '00 00 0E 01 0F 11 0F', b: '10 10 16 19 11 11 1E', c: '00 00 0E 10 10 11 0E', d: '01 01 0D 13 11 11 0F',
  e: '00 00 0E 11 1F 10 0E', f: '06 09 08 1C 08 08 08', g: '00 0F 11 11 0F 01 0E', h: '10 10 16 19 11 11 11',
  i: '04 00 0C 04 04 04 0E', j: '02 00 06 02 02 12 0C', k: '10 10 12 14 18 14 12', l: '0C 04 04 04 04 04 0E',
  m: '00 00 1A 15 15 11 11', n: '00 00 16 19 11 11 11', o: '00 00 0E 11 11 11 0E', p: '00 00 1E 11 1E 10 10',
  q: '00 00 0D 13 0F 01 01', r: '00 00 16 19 10 10 10', s: '00 00 0E 10 0E 01 1E', t: '08 08 1C 08 08 09 06',
  u: '00 00 11 11 11 13 0D', v: '00 00 11 11 11 0A 04', w: '00 00 11 11 15 15 0A', x: '00 00 11 0A 04 0A 11',
  y: '00 00 11 11 0F 01 0E', z: '00 00 1F 02 04 08 1F',
  0: '0E 11 13 15 19 11 0E', 1: '04 0C 04 04 04 04 0E', 2: '0E 11 01 02 04 08 1F', 3: '1F 02 04 02 01 11 0E',
  4: '02 06 0A 12 1F 02 02', 5: '1F 10 1E 01 01 11 0E', 6: '06 08 10 1E 11 11 0E', 7: '1F 01 02 04 08 08 08',
  8: '0E 11 11 0E 11 11 0E', 9: '0E 11 11 0F 01 02 0C',
  ' ': '00 00 00 00 00 00 00', '.': '00 00 00 00 00 0C 0C', ',': '00 00 00 00 0C 04 08', '-': '00 00 00 1F 00 00 00',
  '&': '0C 12 14 08 15 12 0D', "'": '0C 04 08 00 00 00 00', '!': '04 04 04 04 00 00 04', '+': '00 04 04 1F 04 04 00',
  ':': '00 0C 0C 00 0C 0C 00', '/': '00 01 02 04 08 10 00',
};

/** Where the dots of a word go, in steps of one dot. Null if a letter has no dots. */
export function dotMatrix(text: string): { width: number; height: number; dots: [x: number, y: number][] } | null {
  const letters = [...text.trim()];
  if (!letters.length || letters.some((letter) => !Object.hasOwn(GLYPHS, letter))) return null;
  const dots = letters.flatMap((letter, i) =>
    GLYPHS[letter].split(' ').flatMap((row, y) =>
      [0, 1, 2, 3, 4]
        .filter((x) => (parseInt(row, 16) >> (4 - x)) & 1)
        .map((x): [number, number] => [i * 6 + x, y]),
    ),
  );
  return { width: letters.length * 6 - 1, height: 7, dots };
}
